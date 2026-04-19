from flask import Flask, request, jsonify, send_file, render_template
import os
from werkzeug.utils import secure_filename
import uuid
from converters import convert_file, SUPPORTED_CONVERSIONS 
from io import BytesIO

app = Flask(__name__);

UPLOAD_FOLDER = "uploads"
CONVERTED_FOLDER = "converted"
ALLOWED_EXTENSIONS = {
    "txt", "md", "csv", "xlsx",
    "png", "jpg", "jpeg", "webp", "pdf"
}

def allowed_file(filename):
    return '.' in filename and filename.rsplit('.', 1)[1] in ALLOWED_EXTENSIONS


os.makedirs(UPLOAD_FOLDER, exist_ok=True)
app.config["UPLOAD_FOLDER"] = UPLOAD_FOLDER


os.makedirs(CONVERTED_FOLDER, exist_ok=True)
app.config["CONVERTED_FOLDER"] = CONVERTED_FOLDER

@app.route('/')
def index():
    return render_template("index.html")

@app.route('/upload', methods=['POST'])
def upload_file():
    if 'file' not in request.files:
        return jsonify({'error': 'No file is uploaded'}), 400
    
    file = request.files['file']
    if file.filename == "" :
        return jsonify({'error': "No file selected'"}), 400
    
    target_ext = request.form.get("target_type", "").lower().strip()
    if not target_ext:
        return jsonify({"error": "target_type is required"}), 400
    
    
    if not allowed_file(file.filename):
        return jsonify({'error': "File type not allowed"}), 400
    
    original_filename = secure_filename(file.filename)
    unique_id = str(uuid.uuid4())
    filename = f'{unique_id}_{original_filename}'
    
    save_path = os.path.join(app.config['UPLOAD_FOLDER'], filename)
    file.save(save_path)
    
    source_ext = filename.rsplit(".", 1)[1].lower()
    target_ext = request.form.get("target_type")
    
    if target_ext not in SUPPORTED_CONVERSIONS.get(source_ext, []):
        return jsonify({
        "error": f"Conversion from {source_ext} to {target_ext} is not supported"
        }), 400
    
    output_filename = f'{unique_id}.{target_ext}'
    output_path = os.path.join(app.config["CONVERTED_FOLDER"], output_filename)
    
    try:
        convert_file(save_path, output_path, source_ext, target_ext)

        return jsonify({
            "message": "File converted successfully",
            "download_url": f"/download/{output_filename}",
            "output_filename": output_filename
        }), 200
    except Exception as e:
        return jsonify({"error": str(e)}), 500
    
    finally:
        if os.path.exists(save_path):
            os.remove(save_path)
        
@app.route("/download/<filename>")
def download_file(filename):
    safe_filename = secure_filename(filename)
    file_path = os.path.join(app.config["CONVERTED_FOLDER"], safe_filename)

    if not os.path.exists(file_path):
        return jsonify({"error": "File not found"}), 404
    
    with open(file_path, "rb") as f:
        file_data = f.read()
        
    os.remove(file_path)

    return send_file(
        BytesIO(file_data),
        as_attachment=True,
        download_name=safe_filename
    )

if __name__ == '__main__':
    app.run(debug=True)
