#!/usr/bin/env python3
"""
Roost and Rest Stays - Complete Portfolio PDF Engine
Builds 300 DPI Ultra-HD Branded PDFs for all properties in Roost and Rest portfolio.
Host / Director: Mr. Anwar Ahmad (+91 9807486555)
"""

import os
import sys
import time
import glob
import urllib.request
import re
import json
import shutil
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance, ImageFilter
import img2pdf

# Path configuration (Cross-platform: Windows and macOS)
if os.name == 'nt':
    ROOST_REPO = r'C:\RoostAndRest.github.io'
    BASE_DIR = os.path.join(ROOST_REPO, 'property-pdfs')
    USER_PROFILE = os.environ.get('USERPROFILE', r'C:\Users\Praveen singh')
    DESKTOP_DIR = os.path.join(USER_PROFILE, 'Desktop', 'Roost Property PDFs')
    
    f_georgia_b = r'C:\Windows\Fonts\georgiab.ttf'
    f_georgia = r'C:\Windows\Fonts\georgia.ttf'
    f_arial_b = r'C:\Windows\Fonts\arialbd.ttf'
    f_arial = r'C:\Windows\Fonts\arial.ttf'
else:
    BASE_DIR = '/Users/praveen/Developer/Partner Property PDFs/Roost and Rest'
    ROOST_REPO = '/Users/praveen/Developer/RoostAndRest.github.io'
    DESKTOP_DIR = BASE_DIR
    
    f_georgia_b = '/System/Library/Fonts/Supplemental/Georgia Bold.ttf'
    f_georgia = '/System/Library/Fonts/Supplemental/Georgia.ttf'
    f_arial_b = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
    f_arial = '/System/Library/Fonts/Supplemental/Arial.ttf'

LOGO_PATH = os.path.join(ROOST_REPO, 'assets', 'logo-crest.png')
CACHE_ROOT = os.path.join(BASE_DIR, 'portfolio_cache')

os.makedirs(BASE_DIR, exist_ok=True)
os.makedirs(DESKTOP_DIR, exist_ok=True)
os.makedirs(CACHE_ROOT, exist_ok=True)

# Load properties from property_images.json
prop_file = os.path.join(ROOST_REPO, 'property_images.json')
with open(prop_file, 'r', encoding='utf-8') as f:
    PROPERTIES_DICT = json.load(f)

def sanitize_filename(name):
    clean = re.sub(r'[/\\:*?"<>|]', '', name)
    clean = clean.replace(' : ', ' - ').replace(':', ' - ')
    return clean.strip()

def fetch_airbnb_photos(room_id, save_dir, fallback_img=None):
    os.makedirs(save_dir, exist_ok=True)
    existing = sorted(glob.glob(os.path.join(save_dir, 'photo_*.jpg')))
    if len(existing) >= 6:
        return existing

    if not str(room_id).isdigit():
        if fallback_img and not existing:
            dst = os.path.join(save_dir, 'photo_01.jpg')
            for attempt in range(3):
                try:
                    clean_url = fallback_img.split('?')[0] if 'unsplash' not in fallback_img else fallback_img
                    req = urllib.request.Request(clean_url, headers={'User-Agent': 'Mozilla/5.0'})
                    with urllib.request.urlopen(req, timeout=12) as resp:
                        with open(dst, 'wb') as out_f:
                            out_f.write(resp.read())
                    return [dst]
                except Exception as e:
                    time.sleep(1)
        return existing

    url = f"https://www.airbnb.co.in/rooms/{room_id}"
    headers = {'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36'}
    req = urllib.request.Request(url, headers=headers)
    html = ""
    for attempt in range(3):
        try:
            with urllib.request.urlopen(req, timeout=15) as resp:
                html = resp.read().decode('utf-8', errors='ignore')
            if html:
                break
        except Exception as e:
            time.sleep(1.5)

    if not html:
        print(f"Error fetching room {room_id} after 3 attempts")
        if fallback_img and not existing:
            dst = os.path.join(save_dir, 'photo_01.jpg')
            try:
                urllib.request.urlretrieve(fallback_img, dst)
                return [dst]
            except Exception:
                pass
        return existing

    pics = list(set(re.findall(r'https://a0\.muscache\.com/im/pictures/hosting/Hosting-[0-9]+/original/[a-f0-9\-]+\.(?:jpeg|jpg|png|webp)', html)))
    if not pics:
        pics = list(set(re.findall(r'https://a0\.muscache\.com/im/pictures/miso/Hosting-[0-9]+/original/[a-f0-9\-]+\.(?:jpeg|jpg|png|webp)', html)))
    if not pics:
        pics = list(set(re.findall(r'https://a0\.muscache\.com/im/pictures/[a-f0-9\-]+\.(?:jpeg|jpg|png|webp)', html)))

    downloaded = []
    for i, p in enumerate(pics[:35]):
        dst = os.path.join(save_dir, f'photo_{i+1:02d}.jpg')
        if not os.path.exists(dst):
            try:
                r = urllib.request.Request(p, headers={'User-Agent': 'Mozilla/5.0'})
                with urllib.request.urlopen(r, timeout=12) as response:
                    raw_data = response.read()
                    # convert webp/other to standard RGB JPEG
                    with open(dst, 'wb') as df:
                        df.write(raw_data)
                    # verify PIL opens it
                    with Image.open(dst) as tmp_im:
                        if tmp_im.format != 'JPEG':
                            tmp_im.convert('RGB').save(dst, 'JPEG')
            except Exception as e:
                print(f"Photo {i+1} download failed: {e}")
        if os.path.exists(dst):
            downloaded.append(dst)

    if not downloaded and fallback_img:
        dst = os.path.join(save_dir, 'photo_01.jpg')
        try:
            r = urllib.request.Request(fallback_img, headers={'User-Agent': 'Mozilla/5.0'})
            with urllib.request.urlopen(r, timeout=12) as response:
                with open(dst, 'wb') as df:
                    df.write(response.read())
            downloaded.append(dst)
        except Exception:
            pass

    return sorted(downloaded)

def enhance_photo(in_p, out_p):
    try:
        im = Image.open(in_p).convert('RGB')
        w, h = im.size
        long_edge = max(w, h)
        if long_edge < 2200:
            scale = min(2.5, 2400.0 / long_edge)
            im = im.resize((int(w * scale), int(h * scale)), Image.Resampling.LANCZOS)
        im = ImageEnhance.Color(im).enhance(1.08)
        im = ImageEnhance.Contrast(im).enhance(1.05)
        im = im.filter(ImageFilter.UnsharpMask(radius=1.8, percent=130, threshold=2))
        im.save(out_p, 'JPEG', quality=92, subsampling=0)
        return True
    except Exception as e:
        print(f"Enhance error for {in_p}: {e}")
        return False

def create_roost_cover_page(item, hero_path, cache_dir):
    W, H = 2480, 3508  # 300 DPI A4
    im = Image.new('RGB', (W, H), '#FFFFFF')
    draw = ImageDraw.Draw(im)

    font_brand = ImageFont.truetype(f_georgia_b, 62)
    font_brand_sub = ImageFont.truetype(f_arial_b, 32)
    font_tagline = ImageFont.truetype(f_georgia, 36)

    # Dynamic Title Sizing
    name = item['name'].upper()
    if len(name) > 42:
        font_title = ImageFont.truetype(f_georgia_b, 52)
    elif len(name) > 30:
        font_title = ImageFont.truetype(f_georgia_b, 62)
    else:
        font_title = ImageFont.truetype(f_georgia_b, 72)

    font_type = ImageFont.truetype(f_arial_b, 40)
    font_loc = ImageFont.truetype(f_arial_b, 36)
    font_specs = ImageFont.truetype(f_arial_b, 33)
    font_contact_name = ImageFont.truetype(f_arial_b, 36)
    font_contact_sub = ImageFont.truetype(f_arial, 27)
    font_contact_num = ImageFont.truetype(f_arial_b, 36)

    # 1. Header (Deep Obsidian Navy with Teal/Cyan Branding)
    header_h = 300
    draw.rectangle([(0, 0), (W, header_h)], fill='#0F172A')

    # Paste Logo
    logo_size = 230
    if os.path.exists(LOGO_PATH):
        try:
            logo = Image.open(LOGO_PATH).convert('RGBA')
            logo.thumbnail((logo_size, logo_size), Image.Resampling.LANCZOS)
            im.paste(logo, (120, 36), logo)
        except Exception as e:
            print("Logo error:", e)

    draw.text((390, 62), 'ROOST AND REST', fill='#FFFFFF', font=font_brand)
    draw.text((390, 145), 'BOUTIQUE STAYS & LUXURY HOMESTAYS', fill='#0284C7', font=font_brand_sub)
    draw.text((390, 200), '“Your Home in the City of Nawabs”', fill='#94A3B8', font=font_tagline)

    # 2. Cyan / Teal Divider Accent
    draw.rectangle([(0, header_h), (W, header_h + 16)], fill='#0284C7')

    # 3. Property Title & Type
    draw.text((120, 360), name, fill='#0F172A', font=font_title)
    draw.text((120, 465), 'Boutique Serviced Homestay · Fully Air-Conditioned', fill='#0284C7', font=font_type)

    # 4. Location Badge
    draw.rounded_rectangle([(120, 545), (W - 120, 665)], radius=18, fill='#F0F9FF', outline='#BAE6FD', width=3)
    loc_text = "📍 Location: Lucknow, Uttar Pradesh, India"
    draw.text((160, 582), loc_text, fill='#0369A1', font=font_loc)

    # 5. Hero Photo
    target_w = W - 240
    target_h = 2000
    if os.path.exists(hero_path):
        try:
            hero = Image.open(hero_path).convert('RGB')
            hero = ImageEnhance.Color(hero).enhance(1.10)
            hero = ImageEnhance.Contrast(hero).enhance(1.06)
            hero_fitted = ImageOps.fit(hero, (target_w, target_h), Image.Resampling.LANCZOS)
            hero_fitted = hero_fitted.filter(ImageFilter.UnsharpMask(radius=2.0, percent=140, threshold=2))
            im.paste(hero_fitted, (120, 700))
            draw.rounded_rectangle([(120, 700), (120 + target_w, 700 + target_h)], radius=24, outline='#0F172A', width=4)
        except Exception as e:
            print(f"Hero photo processing error: {e}")

    # 6. Specs Bar
    box_y = 2735
    box_h = 145
    draw.rounded_rectangle([(120, box_y), (W - 120, box_y + box_h)], radius=18, fill='#0F172A')
    draw.text((155, box_y + 48), '🛡️ Superhost Verified    🛏️ Luxury Bedrooms    🚿 Attached Baths    📶 High-Speed Wi-Fi    ❄️ 100% AC', fill='#F8FAFC', font=font_specs)

    # 7. Partner Footer
    foot_y = H - 570
    draw.rectangle([(0, foot_y), (W, H)], fill='#F8FAFC')
    draw.line([(120, foot_y), (W - 120, foot_y)], fill='#E2E8F0', width=3)
    draw.text((120, foot_y + 30), '🛡️ Verified Boutique Stay — Roost and Rest Stays (Roots & Rest)', fill='#0F172A', font=ImageFont.truetype(f_georgia_b, 34))
    draw.text((120, foot_y + 85), 'GST Regd: 09BQVPA3404Q1ZB · Dedicated Ground Caretaker · Professional Daily Housekeeping', fill='#64748B', font=ImageFont.truetype(f_arial, 28))

    # Contact Cards
    card_y = foot_y + 155
    card_w = (W - 240 - 50) // 2
    card_h = 210

    # Card 1: Mr. Anwar Ahmad
    draw.rounded_rectangle([(120, card_y), (120 + card_w, card_y + card_h)], radius=18, fill='#FFFFFF', outline='#0284C7', width=3)
    draw.text((160, card_y + 28), '👤 Mr. Anwar Ahmad (Director)', fill='#0F172A', font=font_contact_name)
    draw.text((160, card_y + 88), '📞 Direct Helpline & WhatsApp:', fill='#64748B', font=font_contact_sub)
    draw.text((160, card_y + 135), '+91 98074 86555', fill='#0284C7', font=font_contact_num)

    # Card 2: Central Reservations
    c2_x = 120 + card_w + 50
    draw.rounded_rectangle([(c2_x, card_y), (c2_x + card_w, card_y + card_h)], radius=18, fill='#FFFFFF', outline='#0284C7', width=3)
    draw.text((c2_x + 40, card_y + 28), '🏢 Roost & Rest Reservations', fill='#0F172A', font=font_contact_name)
    draw.text((c2_x + 40, card_y + 88), '✉️ Official Support Email:', fill='#64748B', font=font_contact_sub)
    draw.text((c2_x + 40, card_y + 135), 'theroostandrestlucknow@gmail.com', fill='#0284C7', font=ImageFont.truetype(f_arial_b, 28))

    cover_p = os.path.join(cache_dir, '00_cover_300dpi.jpg')
    im.save(cover_p, 'JPEG', quality=99, subsampling=0)
    return cover_p

def build_single_property_pdf(code, item, force=False):
    slug = code.lower().replace('-', '_')
    prop_cache = os.path.join(CACHE_ROOT, slug)
    os.makedirs(prop_cache, exist_ok=True)
    
    clean_name = sanitize_filename(item['name'])
    pdf_filename = f"{clean_name} ({code}) - Roost and Rest.pdf"
    out_pdf = os.path.join(BASE_DIR, pdf_filename)
    desktop_pdf = os.path.join(DESKTOP_DIR, pdf_filename)

    if not force and os.path.exists(out_pdf) and os.path.getsize(out_pdf) > 200000:
        print(f"⏩ [{code}] Already generated: {pdf_filename} ({os.path.getsize(out_pdf)/(1024*1024):.2f} MB)")
        if not os.path.exists(desktop_pdf):
            try:
                shutil.copy2(out_pdf, desktop_pdf)
            except Exception:
                pass
        return True, os.path.getsize(out_pdf)/(1024*1024), 0
    
    print(f"\n=======================================================")
    print(f"🚀 [{code}] Generating Ultra-HD PDF: {item['name']}")
    print(f"🔗 Airbnb Listing ID: {item.get('id')}")
    print(f"=======================================================")

    raw_dir = os.path.join(prop_cache, 'raw_photos')
    photos = fetch_airbnb_photos(item.get('id'), raw_dir, item.get('imageUrl'))
    if not photos:
        print(f"❌ No photos found for {code}")
        return False, 0, 0

    hero_path = photos[0]
    cover_page = create_roost_cover_page(item, hero_path, prop_cache)

    enhanced_dir = os.path.join(prop_cache, 'enhanced')
    os.makedirs(enhanced_dir, exist_ok=True)
    all_pages = [cover_page]
    for i, p in enumerate(photos):
        dst = os.path.join(enhanced_dir, f"enh_{i+1:02d}.jpg")
        if not os.path.exists(dst):
            enhance_photo(p, dst)
        if os.path.exists(dst):
            all_pages.append(dst)

    a4_portrait = (img2pdf.mm_to_pt(210), img2pdf.mm_to_pt(297))
    a4_landscape = (img2pdf.mm_to_pt(297), img2pdf.mm_to_pt(210))
    fun_p = img2pdf.get_layout_fun(a4_portrait)
    fun_l = img2pdf.get_layout_fun(a4_landscape)

    def dynamic_layout(w, h, ndpi):
        if w > h:
            return fun_l(w, h, ndpi)
        else:
            return fun_p(w, h, ndpi)

    try:
        with open(out_pdf, 'wb') as f:
            f.write(img2pdf.convert(all_pages, layout_fun=dynamic_layout))

        mb = os.path.getsize(out_pdf) / (1024 * 1024)
        print(f"🎉 SUCCESS: Generated '{pdf_filename}' ({mb:.2f} MB, {len(all_pages)} pages)")

        # Copy to Desktop folder for user access
        try:
            shutil.copy2(out_pdf, desktop_pdf)
        except Exception as ce:
            print(f"Desktop copy notice: {ce}")

        return True, mb, len(all_pages)
    except Exception as e:
        print(f"❌ Error compiling PDF for {code}: {e}")
        return False, 0, 0

def main():
    print("🌟 ROOST AND REST STAYS — PORTFOLIO PDF GENERATOR ENGINE 🌟")
    print(f"Total properties in registry: {len(PROPERTIES_DICT)}")
    print(f"Output directory: {BASE_DIR}")
    print(f"Desktop directory: {DESKTOP_DIR}\n")

    results = []
    for code, item in sorted(PROPERTIES_DICT.items()):
        success, mb, pages = build_single_property_pdf(code, item, force=False)
        if success:
            clean_name = sanitize_filename(item['name'])
            results.append((f"{clean_name} ({code})", mb, pages))

    print("\n" + "="*80)
    print("🏁 ROOST AND REST PORTFOLIO REPORT — ALL PDFs READY")
    print("="*80)
    for fname, mb, p in results:
        pages_str = f"{p} pages" if p > 0 else "Ready"
        print(f" • {fname:<60} | {mb:>6.2f} MB | {pages_str}")
    print("="*80)

if __name__ == '__main__':
    main()
