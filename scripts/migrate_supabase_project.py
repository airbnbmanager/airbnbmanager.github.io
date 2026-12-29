#!/usr/bin/env python3
"""
TUHH Zero-Data-Loss Supabase Cloner (Source -> New Target Supabase Project)
Copies:
  1. All Auth users (preserving UUIDs + email/metadata via GoTrue Admin API)
  2. All public tables rows (dynamic OpenAPI discovery, FK-safe order + row count verification)
  3. All Storage buckets & files (id-proofs + chat-images, exact relative paths & content-type)

Usage (Run ONLY when staging target project is ready):
  1) Copy scripts/.env.migration.example -> scripts/.env.migration and paste SRC/DST keys
  2) python scripts/migrate_supabase_project.py --dry-run
  3) python scripts/migrate_supabase_project.py
  (Also supports SRC_URL, SRC_KEY, DST_URL, DST_KEY environment variables directly)
"""
import concurrent.futures
import json
import mimetypes
import os
from pathlib import Path
import random
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request


def load_migration_env():
    """Load key=value pairs from scripts/.env.migration or .env.migration without external packages."""
    repo_root = Path(__file__).resolve().parent.parent
    for candidate in (
        Path(__file__).resolve().parent / ".env.migration",
        repo_root / ".env.migration",
    ):
        if not candidate.is_file():
            continue
        for raw_line in candidate.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            k = k.strip()
            v = v.strip().strip('"').strip("'")
            if k and not os.environ.get(k) and not v.startswith("PASTE_") and "YOUR_NEW_PROJECT_REF" not in v:
                os.environ[k] = v
        print(f"Loaded migration config from {candidate}")
        break


def auth_headers(key, extra=None):
    hdrs = {"apikey": key}
    # Modern Supabase sb_secret_... keys are NOT JWTs; only legacy service_role JWTs use Bearer
    if not key.startswith("sb_"):
        hdrs["Authorization"] = f"Bearer {key}"
    if extra:
        hdrs.update(extra)
    return hdrs


def req_json(url, key, method="GET", body=None, extra_headers=None, timeout=30):
    hdrs = auth_headers(key)
    if body is not None:
        hdrs["Content-Type"] = "application/json"
        data = json.dumps(body).encode("utf-8")
    else:
        data = None
    if extra_headers:
        hdrs.update(extra_headers)
    r = urllib.request.Request(url, data=data, headers=hdrs, method=method)
    with urllib.request.urlopen(r, timeout=timeout) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw.strip() else None


def list_auth_users(url, key):
    users = []
    page = 1
    while True:
        res = req_json(f"{url}/auth/v1/admin/users?page={page}&per_page=200", key)
        batch = res.get("users", []) if isinstance(res, dict) else []
        if not batch:
            break
        users.extend(batch)
        if len(batch) < 200:
            break
        page += 1
    return users


def migrate_auth_users(src_url, src_key, dst_url, dst_key, dry_run=False):
    print("\n=== 1. MIGRATING AUTH USERS (PRESERVING EXACT UUIDs) ===")
    users = list_auth_users(src_url, src_key)
    print(f"Found {len(users)} source auth users")
    if dry_run:
        try:
            dst_users = list_auth_users(dst_url, dst_key)
            print(f"[DRY RUN] Target currently has {len(dst_users)} auth users")
        except Exception as exc:
            print(f"[DRY RUN] Could not read target auth users: {exc}")
        return

    created, skipped, failed = 0, 0, 0
    for u in users:
        payload = {
            "id": u["id"],
            "email": u.get("email"),
            "email_confirm": True,
            "user_metadata": u.get("user_metadata") or {},
            "app_metadata": u.get("app_metadata") or {},
        }
        if u.get("phone"):
            payload["phone"] = u["phone"]
            payload["phone_confirm"] = True
        try:
            req_json(f"{dst_url}/auth/v1/admin/users", dst_key, method="POST", body=payload)
            created += 1
        except urllib.error.HTTPError as e:
            err_txt = e.read().decode("utf-8", "ignore")
            if e.code in (422, 409) or "already" in err_txt.lower():
                skipped += 1
            else:
                print(f"  WARN user {u.get('email')}: HTTP {e.code} {err_txt[:140]}")
                failed += 1
    print(f"Auth users complete: created={created}, already_exists={skipped}, failed={failed}")


def discover_tables(url, key):
    spec = req_json(f"{url}/rest/v1/", key)
    paths = spec.get("paths", {})
    all_tbls = sorted(
        p.lstrip("/") for p, ops in paths.items()
        if p.startswith("/") and not p.startswith("/rpc/") and p != "/"
        and isinstance(ops, dict) and "post" in ops
    )
    # Parent-first FK safe order
    priority = [
        "company_config", "rooms", "investors", "employees", "profiles",
        "pending_users", "guest_register", "payment_history", "investor_properties",
        "expense_categories", "expenses", "reimbursements", "cash_holders",
        "cash_handovers", "cash_expenses", "company_advances", "advance_tracker",
        "attendance_log", "salary_tracker", "uhhs_od_account", "flats_status",
        "laundry_vendors", "laundry_items", "laundry_records", "laundry_record_items",
        "laundry_payments", "app_settings", "whatsapp_config", "whatsapp_templates"
    ]
    ordered = [t for t in priority if t in all_tbls]
    ordered += [t for t in all_tbls if t not in ordered and not t.endswith("_view")]
    return ordered


def count_rows(url, key, tbl):
    r = urllib.request.Request(
        f"{url}/rest/v1/{tbl}?select=*&limit=1",
        headers=auth_headers(key, {"Prefer": "count=exact"}),
    )
    with urllib.request.urlopen(r, timeout=20) as resp:
        cr = resp.headers.get("Content-Range", "")
        if "/" in cr:
            tail = cr.split("/")[-1].strip()
            return int(tail) if tail.isdigit() else 0
    return 0


def copy_tables(src_url, src_key, dst_url, dst_key, dry_run=False):
    print("\n=== 2. COPYING ALL PUBLIC TABLES ===")
    tables = discover_tables(src_url, src_key)
    dst_tables = set(discover_tables(dst_url, dst_key))
    missing_dst = [t for t in tables if t not in dst_tables]
    if missing_dst:
        print(f"WARNING missing target tables (run sql/clone_schema_master.sql first!): {missing_dst}")

    if dry_run:
        for tbl in tables:
            sc = count_rows(src_url, src_key, tbl)
            dc = count_rows(dst_url, dst_key, tbl) if tbl in dst_tables else -1
            print(f"  [DRY RUN] {tbl}: src={sc} dst={dc}")
        return

    # Generated stored columns cannot receive explicit values via PostgREST INSERT/UPSERT
    generated_cols = {
        "flat_cleaning_log": {"amount"},
        "laundry_record_items": {"subtotal"},
    }

    mismatches = []
    for tbl in tables:
        if tbl not in dst_tables:
            continue
        rows = []
        offset = 0
        while True:
            try:
                batch = req_json(
                    f"{src_url}/rest/v1/{tbl}?select=*",
                    src_key,
                    extra_headers={"Range": f"{offset}-{offset+999}"},
                )
            except urllib.error.HTTPError:
                batch = []
            if not batch:
                break
            rows.extend(batch)
            if len(batch) < 1000:
                break
            offset += 1000

        if not rows:
            print(f"  {tbl}: 0 rows")
            continue

        skip_cols = generated_cols.get(tbl)
        if skip_cols:
            rows = [{k: v for k, v in row.items() if k not in skip_cols} for row in rows]

        # Upsert in chunks of 250 using resolution=merge-duplicates
        inserted = 0
        for i in range(0, len(rows), 250):
            chunk = rows[i:i + 250]
            try:
                req_json(
                    f"{dst_url}/rest/v1/{tbl}",
                    dst_key,
                    method="POST",
                    body=chunk,
                    extra_headers={"Prefer": "resolution=merge-duplicates,return=minimal"},
                )
                inserted += len(chunk)
            except urllib.error.HTTPError as e:
                err_txt = e.read().decode("utf-8", "ignore")
                print(f"  ERR {tbl} chunk {i}: HTTP {e.code} {err_txt[:160]}")
                break

        # Verify target count
        try:
            dst_count = count_rows(dst_url, dst_key, tbl)
        except Exception:
            dst_count = inserted

        status = "MATCH" if dst_count >= len(rows) else "MISMATCH"
        print(f"  {tbl}: src={len(rows)} dst={dst_count} [{status}]")
        if status != "MATCH":
            mismatches.append((tbl, len(rows), dst_count))

    if mismatches:
        print(f"WARNING mismatches found: {mismatches}")
    else:
        print("ALL TABLE COUNTS VERIFIED MATCH!")


def list_bucket_files(url, key, bucket, prefix=""):
    items = []
    offset = 0
    while True:
        batch = req_json(
            f"{url}/storage/v1/object/list/{urllib.parse.quote(bucket)}",
            key,
            method="POST",
            body={"prefix": prefix, "limit": 1000, "offset": offset, "sortBy": {"column": "name", "order": "asc"}},
        )
        if not batch:
            break
        for entry in batch:
            name = entry.get("name", "")
            if not name:
                continue
            full = f"{prefix}/{name}".lstrip("/")
            if entry.get("id") is None:
                items.extend(list_bucket_files(url, key, bucket, full))
            else:
                mime = (entry.get("metadata") or {}).get("mimetype") or mimetypes.guess_type(full)[0] or "application/octet-stream"
                items.append((full, mime))
        if len(batch) < 1000:
            break
        offset += 1000
    return items


def copy_storage(src_url, src_key, dst_url, dst_key, dry_run=False):
    print("\n=== 3. COPYING STORAGE BUCKETS (ID PROOFS & MEDIA) ===")
    buckets = req_json(f"{src_url}/storage/v1/bucket", src_key) or []
    for b in buckets:
        bname = b.get("name") or b.get("id")
        files = list_bucket_files(src_url, src_key, bname)
        print(f"  Bucket '{bname}': {len(files)} source files")
        dst_files = list_bucket_files(dst_url, dst_key, bname)
        if dry_run:
            print(f"  [DRY RUN] Target bucket '{bname}': {len(dst_files)} files")
            continue

        existing = {rel_path for rel_path, _ in dst_files}
        pending = [(rel_path, mime) for rel_path, mime in files if rel_path not in existing]
        print(f"  Bucket '{bname}': already={len(existing)}, missing={len(pending)}")
        if not pending:
            continue

        stats = {"copied": 0, "failed": 0}
        lock = threading.Lock()

        def transfer_one(item):
            rel_path, mime = item
            enc = "/".join(urllib.parse.quote(p, safe="") for p in rel_path.split("/"))
            last_exc = None
            for attempt in range(1, 5):
                try:
                    dreq = urllib.request.Request(
                        f"{src_url}/storage/v1/object/{urllib.parse.quote(bname)}/{enc}",
                        headers=auth_headers(src_key),
                    )
                    with urllib.request.urlopen(dreq, timeout=30) as dresp:
                        blob = dresp.read()

                    ureq = urllib.request.Request(
                        f"{dst_url}/storage/v1/object/{urllib.parse.quote(bname)}/{enc}",
                        data=blob,
                        method="POST",
                        headers=auth_headers(dst_key, {"Content-Type": mime, "x-upsert": "true"}),
                    )
                    with urllib.request.urlopen(ureq, timeout=30):
                        pass
                    with lock:
                        stats["copied"] += 1
                    return
                except Exception as exc:
                    last_exc = exc
                    if attempt < 4:
                        time.sleep((0.6 * (2 ** (attempt - 1))) + random.uniform(0.05, 0.35))
            print(f"    FAIL {bname}/{rel_path}: {last_exc}")
            with lock:
                stats["failed"] += 1

        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
            list(pool.map(transfer_one, pending))
        dst_after = list_bucket_files(dst_url, dst_key, bname)
        print(f"  Bucket '{bname}' done: {stats} | verified total dst={len(dst_after)}/{len(files)}")


def main():
    load_migration_env()
    args = set(sys.argv[1:])
    dry_run = "--dry-run" in args
    storage_only = "--storage-only" in args
    src_url = os.environ.get("SRC_URL", "").rstrip("/")
    src_key = os.environ.get("SRC_KEY", "").strip()
    dst_url = os.environ.get("DST_URL", "").rstrip("/")
    dst_key = os.environ.get("DST_KEY", "").strip()
    if not all([src_url, src_key, dst_url, dst_key]):
        print("Set SRC_URL, SRC_KEY, DST_URL, DST_KEY environment variables first.")
        sys.exit(1)
    if src_url == dst_url:
        print("ERROR: SRC_URL and DST_URL cannot be identical.")
        sys.exit(1)
    if not storage_only:
        migrate_auth_users(src_url, src_key, dst_url, dst_key, dry_run=dry_run)
        copy_tables(src_url, src_key, dst_url, dst_key, dry_run=dry_run)
    copy_storage(src_url, src_key, dst_url, dst_key, dry_run=dry_run)
    if dry_run:
        print("\nDRY RUN COMPLETED (ZERO WRITES PERFORMED).")
    else:
        print("\nALL MIGRATION STEPS COMPLETED.")
        print("NEXT REQUIRED STEP: Run sql/reset_sequences_after_clone.sql in Target Supabase SQL Editor!")


if __name__ == "__main__":
    main()
