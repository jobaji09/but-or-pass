from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from fastapi.responses import FileResponse

from app import models, schemas, crud, utils
from app.database import engine, Base, get_db

# Create DB tables on startup
Base.metadata.create_all(bind=engine)

app = FastAPI(title="Buy or Pass API")

# Serve the frontend files and processed images
app.mount("/static", StaticFiles(directory="static"), name="static")


@app.get("/health")
def health_check():
    return {"status": "online", "server_time": datetime.utcnow()}


# --- PRODUCT ENDPOINTS ---


@app.post("/products", response_model=schemas.Product, tags=["Inventory"])
def create_product(
    name: str = Form(...),
    category: str = Form(...),
    image: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    # 1. Process and save image
    image_path = utils.save_and_optimize_image(image)

    # 2. Prepare Pydantic model for CRUD
    product_in = schemas.ProductCreate(name=name, category=category)

    # 3. Save to SQLite
    return crud.create_product(db=db, product=product_in, image_path=image_path)


@app.get("/products", response_model=List[schemas.Product], tags=["Inventory"])
def read_products(skip: int = 0, limit: int = 100, db: Session = Depends(get_db)):
    return crud.get_products(db, skip=skip, limit=limit)


# --- SYNC ENDPOINTS ---


@app.post("/sync/push", tags=["Synchronization"])
def sync_offline_reviews(
    reviews: List[schemas.ReviewCreate], db: Session = Depends(get_db)
):
    """Upsert reviews collected offline."""
    results = []
    for review in reviews:
        db_review = crud.sync_review(db, review=review)
        results.append(db_review)
    return {"status": "success", "synced_count": len(results)}


@app.get("/sync/pull", response_model=List[schemas.Review], tags=["Synchronization"])
def get_new_updates(last_sync: datetime, db: Session = Depends(get_db)):
    """Fetch updates from other users since last_sync."""
    return crud.get_updates_since(db, last_sync=last_sync)


@app.get("/")
async def read_index():
    return FileResponse("static/index.html")
