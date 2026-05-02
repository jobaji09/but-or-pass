from PIL import Image
import os
import uuid

UPLOAD_DIR = "static/uploads"

def save_and_optimize_image(upload_file) -> str:
    # Ensure directory exists
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    
    # Generate unique filename to avoid collisions
    filename = f"{uuid.uuid4()}.webp"
    file_path = os.path.join(UPLOAD_DIR, filename)
    
    # Open and process with Pillow
    img = Image.open(upload_file.file)
    
    # Convert to RGB if necessary (e.g., from PNG with alpha)
    if img.mode in ("RGBA", "P"):
        img = img.convert("RGB")
        
    # Resize: Max 800px on either side
    img.thumbnail((800, 800))
    
    # Save as WebP (high compression, great for mobile)
    img.save(file_path, "WEBP", quality=80)
    
    return f"/static/uploads/{filename}"