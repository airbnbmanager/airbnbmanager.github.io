#!/usr/bin/env python3
"""
A Square Stay - Dedicated Branded PDF Engine (300 DPI Ultra-HD)
Property: Sukoon-e-Awadh Lake View (Airbnb: 1713435984143453962)
Host: Mr. Alauddin Khan (+91 9415202258)
"""

import os
import sys
import time
import glob
from PIL import Image, ImageDraw, ImageFont, ImageOps, ImageEnhance, ImageFilter
import img2pdf

BASE_DIR = '/Users/praveen/Developer/Partner Property PDFs/A Square Stay'
PHOTOS_DIR = os.path.join(BASE_DIR, 'Sukoon_e_Awadh_Lake_View_Photos')
CACHE_DIR = os.path.join(BASE_DIR, 'enhanced_cache')
LOGO_PATH = os.path.join(BASE_DIR, 'a_square_stay_logo_hires.png')
OUTPUT_PDF = os.path.join(BASE_DIR, 'Sukoon-e-Awadh Lake View - A Square Stay.pdf')

os.makedirs(CACHE_DIR, exist_ok=True)

def enhance_photo(in_path, out_path):
    try:
        im = Image.open(in_path).convert('RGB')
        w, h = im.size
        
        long_edge = max(w, h)
        if long_edge < 2200:
            scale = min(2.5, 2400.0 / long_edge)
            new_w = int(w * scale)
            new_h = int(h * scale)
            im = im.resize((new_w, new_h), Image.Resampling.LANCZOS)
            
        im = ImageEnhance.Color(im).enhance(1.08)
        im = ImageEnhance.Contrast(im).enhance(1.05)
        im = im.filter(ImageFilter.UnsharpMask(radius=1.8, percent=130, threshold=2))
        
        im.save(out_path, 'JPEG', quality=92, subsampling=0)
        return True
    except Exception as e:
        print(f"Error enhancing {in_path}: {e}")
        return False

def create_a_square_cover_page():
    W, H = 2480, 3508  # 300 DPI A4
    im = Image.new('RGB', (W, H), '#FFFFFF')
    draw = ImageDraw.Draw(im)

    f_bold = '/System/Library/Fonts/Supplemental/Arial Bold.ttf'
    f_reg = '/System/Library/Fonts/Supplemental/Arial.ttf'

    font_brand = ImageFont.truetype(f_bold, 58)
    font_brand_sub = ImageFont.truetype(f_bold, 30)
    font_tagline = ImageFont.truetype(f_reg, 30)
    font_title = ImageFont.truetype(f_bold, 82)
    font_type = ImageFont.truetype(f_bold, 42)
    font_loc = ImageFont.truetype(f_bold, 36)
    font_specs = ImageFont.truetype(f_bold, 34)
    font_contact_name = ImageFont.truetype(f_bold, 36)
    font_contact_sub = ImageFont.truetype(f_reg, 28)
    font_contact_num = ImageFont.truetype(f_bold, 38)

    # 1. Premium Dark Header Bar
    header_h = 300
    draw.rectangle([(0, 0), (W, header_h)], fill='#0F172A')

    # Paste Logo
    logo_size = 230
    if os.path.exists(LOGO_PATH):
        try:
            logo = Image.open(LOGO_PATH).convert('RGBA')
            logo = logo.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
            
            # White rounded card background for contrast
            card_mask = Image.new('L', (logo_size, logo_size), 0)
            cm_draw = ImageDraw.Draw(card_mask)
            cm_draw.rounded_rectangle([(0, 0), (logo_size, logo_size)], radius=36, fill=255)
            
            white_bg = Image.new('RGBA', (logo_size, logo_size), '#FFFFFF')
            draw.rounded_rectangle([(114, 30), (126 + logo_size, 42 + logo_size)], radius=40, fill='#EA580C')
            im.paste(white_bg, (120, 36), card_mask)
            im.paste(logo, (120, 36), logo)
        except Exception as e:
            print(f"Error pasting logo: {e}")

    draw.text((390, 60), 'A SQUARE STAY', fill='#FFFFFF', font=font_brand)
    draw.text((390, 140), 'LUXURY SERVICED HOMESTAYS & SUITES · LUCKNOW', fill='#EA580C', font=font_brand_sub)
    draw.text((390, 195), '“Feel At Home · Safe, Comfortable & Luxurious Stays”', fill='#94A3B8', font=font_tagline)

    # 2. Saffron-Orange Divider Accent Line
    draw.rectangle([(0, header_h), (W, header_h + 16)], fill='#EA580C')

    # 3. Property Title & Type
    draw.text((120, 360), 'SUKOON-E-AWADH LAKE VIEW', fill='#0F172A', font=font_title)
    draw.text((120, 475), '2 BHK Luxury Lake View Stay · 2 Master Bedrooms · 2 Baths', fill='#EA580C', font=font_type)

    # 4. Location Callout Badge
    draw.rounded_rectangle([(120, 560), (W - 120, 680)], radius=18, fill='#FFF7ED', outline='#FDBA74', width=3)
    loc_text = "📍 Location: Lake Promenade View, Lucknow, Uttar Pradesh, India"
    draw.text((160, 598), loc_text, fill='#9A3412', font=font_loc)

    # 5. Hero Photo Frame
    raw_files = sorted(glob.glob(os.path.join(PHOTOS_DIR, '*.jpg')))
    hero_raw = raw_files[0] if raw_files else None
    target_w = W - 240
    target_h = 1980
    if hero_raw and os.path.exists(hero_raw):
        try:
            hero = Image.open(hero_raw).convert('RGB')
            hero = ImageEnhance.Color(hero).enhance(1.08)
            hero = ImageEnhance.Contrast(hero).enhance(1.05)
            hero_fitted = ImageOps.fit(hero, (target_w, target_h), Image.Resampling.LANCZOS)
            hero_fitted = hero_fitted.filter(ImageFilter.UnsharpMask(radius=2.0, percent=140, threshold=2))
            im.paste(hero_fitted, (120, 720))
            draw.rounded_rectangle([(120, 720), (120 + target_w, 720 + target_h)], radius=24, outline='#0F172A', width=4)
        except Exception as e:
            print(f"Error inserting hero photo: {e}")

    # 6. Specs & Amenity Highlights Bar
    box_y = 2750
    box_h = 155
    draw.rounded_rectangle([(120, box_y), (W - 120, box_y + box_h)], radius=18, fill='#0F172A')
    specs_text = "🌅 Lake View    🛏️ 2 Master Beds    🚿 2 Baths    👥 Up to 6 Guests    ❄️ 100% AC    📶 Wi-Fi"
    draw.text((165, box_y + 54), specs_text, fill='#FFF7ED', font=font_specs)

    # 7. Trust & Direct Host Booking Footer
    foot_y = H - 540
    draw.rectangle([(0, foot_y), (W, H)], fill='#FDFBF7')
    draw.line([(120, foot_y), (W - 120, foot_y)], fill='#FED7AA', width=3)

    draw.text((120, foot_y + 36), '🛡️ Verified Luxury Serviced Homestay — A Square Stay', fill='#0F172A', font=ImageFont.truetype(f_bold, 35))
    draw.text((120, foot_y + 96), '⭐ 5.0 Rating Superhost · Dedicated Caretaker · Professional Daily Housekeeping · 100% Sanitized Linens', fill='#78350F', font=ImageFont.truetype(f_reg, 29))

    # Host Contact Card
    card_y = foot_y + 170
    card_w = W - 240
    card_h = 210

    # Prominent Full Width Host Card
    draw.rounded_rectangle([(120, card_y), (120 + card_w, card_y + card_h)], radius=18, fill='#FFFFFF', outline='#EA580C', width=4)
    draw.text((160, card_y + 35), '👤 Mr. Alauddin Khan (Founder & Superhost · A Square Stay)', fill='#0F172A', font=font_contact_name)
    draw.text((160, card_y + 95), '📞 Direct Reservations & WhatsApp Booking:', fill='#78350F', font=font_contact_sub)
    draw.text((160, card_y + 140), '+91 9415202258', fill='#EA580C', font=font_contact_num)

    # Verified Superhost Badge on Right Side of Card
    draw.rounded_rectangle([(W - 550, card_y + 40), (W - 160, card_y + 170)], radius=14, fill='#FFF7ED', outline='#FDBA74', width=2)
    draw.text((W - 520, card_y + 65), '🌟 SUPERHOST', fill='#EA580C', font=ImageFont.truetype(f_bold, 30))
    draw.text((W - 520, card_y + 115), '⭐ 5.0 Star Rating', fill='#9A3412', font=ImageFont.truetype(f_bold, 28))

    cover_file = os.path.join(CACHE_DIR, '00_sukoon_cover_300dpi.jpg')
    im.save(cover_file, 'JPEG', quality=99, subsampling=0)
    print(f"✓ 300 DPI Cover Page generated: {cover_file}")
    return cover_file

def build_pdf():
    t0 = time.time()
    cover_page = create_a_square_cover_page()

    raw_photos = sorted(glob.glob(os.path.join(PHOTOS_DIR, '*.jpg')))
    print(f"Enhancing and preparing {len(raw_photos)} original photos...")
    
    enhanced_pages = [cover_page]
    for i, p in enumerate(raw_photos):
        out_name = f"enhanced_{i+1:03d}.jpg"
        out_p = os.path.join(CACHE_DIR, out_name)
        if not os.path.exists(out_p):
            enhance_photo(p, out_p)
        enhanced_pages.append(out_p)

    a4_portrait = (img2pdf.mm_to_pt(210), img2pdf.mm_to_pt(297))
    a4_landscape = (img2pdf.mm_to_pt(297), img2pdf.mm_to_pt(210))

    fun_p = img2pdf.get_layout_fun(a4_portrait)
    fun_l = img2pdf.get_layout_fun(a4_landscape)

    def dynamic_layout(imgwidthpx, imgheightpx, ndpi):
        if imgwidthpx > imgheightpx:
            return fun_l(imgwidthpx, imgheightpx, ndpi)
        else:
            return fun_p(imgwidthpx, imgheightpx, ndpi)

    print(f"Compiling Ultra-HD PDF with dynamic auto-orientation (Zero White Bars)...")
    with open(OUTPUT_PDF, 'wb') as f:
        f.write(img2pdf.convert(enhanced_pages, layout_fun=dynamic_layout))

    mb = os.path.getsize(OUTPUT_PDF) / (1024 * 1024)
    print("\n" + "="*80)
    print(f"🎉 SUCCESS: Generated A Square Stay PDF at:")
    print(f"   '{OUTPUT_PDF}'")
    print(f"   Size: {mb:.2f} MB | Total Pages: {len(enhanced_pages)} | Time: {time.time()-t0:.2f}s")
    print("="*80)
    return OUTPUT_PDF, mb, len(enhanced_pages)

if __name__ == '__main__':
    build_pdf()
