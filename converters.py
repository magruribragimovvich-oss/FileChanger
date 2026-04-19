import pandas as pd
from PIL import Image
from fpdf import FPDF

SUPPORTED_CONVERSIONS = {
    "png": ["jpg", "jpeg", "webp", "pdf"],
    "jpg": ["png", "jpeg", "webp", "pdf"],
    "jpeg": ["png", "jpg", "webp", "pdf"],
    "webp": ["png", "jpg", "jpeg", "pdf"],
    "txt": ["md", "pdf"],
    "md": ["txt"],
    "csv": ["xlsx"],
    "xlsx": ["csv"],
    "pdf": []
}

def convert_file(input_path, output_path, source_ext, target_ext):
    if source_ext == "txt" and target_ext == "pdf":
        pdf = FPDF()
        pdf.set_auto_page_break(auto=True, margin=15)
        pdf.add_page()
        pdf.set_font("Arial", size=12)

        with open(input_path, "r", encoding="utf-8") as f:
            for line in f:
                pdf.multi_cell(0, 10, line.rstrip())

        pdf.output(output_path)
        return
    
    if source_ext in {"png", "jpg", "jpeg", "webp"} and target_ext == "pdf":
        img = Image.open(input_path)

        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        img.save(output_path, "PDF")
        return
    
    if source_ext in {"png", "jpg", "jpeg", "webp"} and target_ext in {"png", "jpg", "jpeg", "webp"}:
        img = Image.open(input_path)

        # Some formats (like PNG) have transparency, JPG does not
        if img.mode in ("RGBA", "P"):
            img = img.convert("RGB")

        img.save(output_path, target_ext.upper())
        return

    if source_ext == "csv" and target_ext == "xlsx":
        df = pd.read_csv(input_path)
        df.to_excel(output_path, index=False)
        return
    
    if source_ext == "xlsx" and target_ext == "csv":
        df = pd.read_excel(input_path)
        df.to_csv(output_path, index=False)
        return

    raise ValueError(f"Conversion not implemented: {source_ext} -> {target_ext}")