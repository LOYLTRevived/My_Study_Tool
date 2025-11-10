import os
import sys
import subprocess
from pdf2image import convert_from_path, pdfinfo_from_path
from PyPDF2 import PdfMerger
from concurrent.futures import ThreadPoolExecutor, as_completed
import shutil
import pikepdf  # Make sure you have this installed: pip install pikepdf

# === Set your Tesseract path here ===
TESSERACT_PATH = r"C:\Program Files\Tesseract-OCR\tesseract.exe"

def ocr_page(image_path, output_pdf_path):
    """Run Tesseract OCR on a single image to create a PDF."""
    print(f"    📝 OCR start: {os.path.basename(image_path)} → {output_pdf_path}")
    try:
        result = subprocess.run(
            [TESSERACT_PATH, image_path, os.path.splitext(output_pdf_path)[0], "pdf"],
            capture_output=True,
            text=True
        )
        if result.returncode != 0:
            print(f"    ❌ Tesseract failed for {image_path}:\n{result.stderr}")
            return None
        print(f"    ✅ OCR done: {os.path.basename(image_path)}")
        return output_pdf_path
    except FileNotFoundError:
        print(f"    ❌ Tesseract executable not found at {TESSERACT_PATH}")
        return None

def compress_pdf(input_pdf, output_pdf):
    """Compress the PDF using pikepdf."""
    print(f"\n🗜 Compressing PDF: {input_pdf} → {output_pdf}")
    try:
        with pikepdf.open(input_pdf) as pdf:
            pdf.save(output_pdf)  # Automatic stream compression
        print(f"✅ Compression complete: {output_pdf}")
    except Exception as e:
        print(f"❌ PDF compression failed: {e}")

def main():
    if len(sys.argv) < 2:
        print("Usage: python PDF_prep.py path_to_pdf")
        sys.exit(1)

    input_pdf = sys.argv[1]
    if not os.path.exists(input_pdf):
        print(f"❌ File not found: {input_pdf}")
        sys.exit(1)

    poppler_dir = r"C:\poppler-25.07.0\Library\bin"
    if not os.path.exists(poppler_dir):
        print(f"❌ Poppler bin directory not found: {poppler_dir}")
        sys.exit(1)

    temp_dir = os.path.join(os.path.dirname(input_pdf), "ocr_temp")
    os.makedirs(temp_dir, exist_ok=True)

    searchable_pdf = os.path.splitext(input_pdf)[0] + "_searchable.pdf"
    compressed_pdf = os.path.splitext(input_pdf)[0] + "_searchable_compressed.pdf"

    print("\n🔍 Reading PDF info...")
    pdf_info = pdfinfo_from_path(input_pdf, poppler_path=poppler_dir)
    num_pages = pdf_info["Pages"]
    print(f"✅ PDF has {num_pages} pages.")

    print("\n📄 Converting PDF pages to color JPEG images...")
    page_image_paths = []
    for i in range(1, num_pages + 1):
        print(f"  ➡ Converting page {i}/{num_pages}...")
        pages = convert_from_path(
            input_pdf,
            dpi=150,               
            first_page=i,
            last_page=i,
            poppler_path=poppler_dir,
            fmt="jpeg"
        )
        image_path = os.path.join(temp_dir, f"page_{i}.jpg")
        pages[0].save(image_path, "JPEG", quality=85)
        page_image_paths.append(image_path)
        print(f"    ✅ Page {i} saved as JPEG.")

    print("\n🖋 Preparing OCR tasks...")
    tasks = []
    page_pdf_paths = []
    for i, img_path in enumerate(page_image_paths):
        pdf_path = os.path.join(temp_dir, f"page_{i}.pdf")
        tasks.append((img_path, pdf_path))
        page_pdf_paths.append(pdf_path)

    print("\n⚡ Running OCR on each page in parallel...")
    max_workers = min(8, os.cpu_count() or 1)
    with ThreadPoolExecutor(max_workers=max_workers) as executor:
        future_to_page = {executor.submit(ocr_page, img, pdf): i for i, (img, pdf) in enumerate(tasks)}
        for future in as_completed(future_to_page):
            i = future_to_page[future]
            result = future.result()
            if result:
                print(f"  🎯 Finished OCR Page {i+1}/{num_pages}")
            else:
                print(f"  ❌ OCR failed for Page {i+1}")

    # Filter out any pages where OCR failed
    page_pdf_paths = [pdf for pdf in page_pdf_paths if os.path.exists(pdf)]
    if not page_pdf_paths:
        print("❌ No OCR PDFs were created. Exiting.")
        sys.exit(1)

    print("\n📑 Merging OCR pages into final PDF...")
    merger = PdfMerger()
    for i, pdf in enumerate(page_pdf_paths):
        merger.append(pdf)
        if (i + 1) % 10 == 0 or (i + 1) == len(page_pdf_paths):
            print(f"  🔗 Merged {i+1}/{len(page_pdf_paths)} pages...")
    merger.write(searchable_pdf)
    merger.close()
    print(f"\n✅ Searchable PDF created: {searchable_pdf}")

    # Compress the final PDF
    compress_pdf(searchable_pdf, compressed_pdf)

    print("\n🧹 Cleaning up temporary files...")
    shutil.rmtree(temp_dir, ignore_errors=True)
    print("Cleanup complete.")

if __name__ == "__main__":
    main()
