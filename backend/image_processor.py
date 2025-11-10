import os
from doctr.io import DocumentFile
from doctr.models import ocr_predictor

# Initialize the OCR model once at the module level.
# This model performs both text detection ('db_resnet50') and recognition ('crnn_vgg16_bn').
OCR_MODEL = ocr_predictor(det_arch='db_resnet50', reco_arch='crnn_vgg16_bn', pretrained=True)

def process_image_to_searchable_pdf(image_path: str, output_path: str) -> bool:
    """
    Processes a single image file (e.g., a captured camera frame) using docTR for 
    end-to-end OCR and generates a text-searchable PDF, which is the standard 
    document format for the rest of the application.

    Args:
        image_path (str): Path to the input image file.
        output_path (str): Path to save the resulting searchable PDF file.
                           The file extension is automatically corrected to .pdf if missing.

    Returns:
        bool: True if the PDF was created successfully, False otherwise.
    """
    print(f"\n--- Starting docTR OCR and PDF generation for: {image_path} ---")

    # 1. Load the image from the path
    try:
        # DocumentFile.from_images expects a list of paths
        doc = DocumentFile.from_images([image_path])
    except Exception as e:
        print(f"Error loading image with docTR: {e}")
        return False

    # 2. Process the document (detection and recognition)
    try:
        result = OCR_MODEL(doc)
    except Exception as e:
        print(f"Error running OCR model: {e}")
        return False

    # 3. Generate the final text-searchable PDF
    try:
        # Ensure the output path ends in .pdf
        pdf_output_path = output_path
        if not pdf_output_path.lower().endswith('.pdf'):
            pdf_output_path = os.path.splitext(output_path)[0] + '.pdf'

        # docTR's export_as_pdf method creates the searchable PDF
        # This is a key correction from the original logic.
        result.export_as_pdf(pdf_output_path)
        print(f"--- Successfully created text-searchable PDF at {pdf_output_path} ---")
        return True
    except Exception as e:
        print(f"Error generating PDF: {e}")
        return False

if __name__ == '__main__':
    # This block would require docTR and an image file to run
    print("OCR utility ready. Requires integration into main application workflow.")