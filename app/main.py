from fastapi import FastAPI, Depends, HTTPException, UploadFile, File, Form
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session
from typing import List
from datetime import datetime
from fastapi.responses import FileResponse
from fastapi import FastAPI, Request
from fastapi.responses import HTMLResponse
from fastapi.templating import Jinja2Templates
from fastapi.staticfiles import StaticFiles
from sqlalchemy import desc

from app import auth, models, schemas, crud, utils
from app.database import engine, Base, get_db

# Create DB tables on startup
Base.metadata.create_all(bind=engine)

# Configuramos la carpeta de plantillas
templates = Jinja2Templates(directory="templates")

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


@app.get("/products", response_model=schemas.PaginatedProducts, tags=["Inventory"])
def read_products(page: int = 1, size: int = 10, db: Session = Depends(get_db)):
    offset = (page - 1) * size
    print(f"Fetching products with offset {offset} and limit {size}")
    items = (
        db.query(models.Product)
        .order_by(desc(models.Product.created_at))
        .offset(offset)
        .limit(size)
        .all()
    )

    print(f"Fetched {len(items)} products from database")
    return {"items": items, "page": page}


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


@app.get("/", response_class=HTMLResponse)
async def home(request: Request):
    # Lógica simple: si no hay cookie de usuario, mandarlo al login
    # user_session = request.cookies.get("session_id")

    # if not user_session:
    #     return templates.TemplateResponse(
    #         request=request, name="login.html", context={"request": request}
    #     )

    return templates.TemplateResponse(
        request=request, name="index.html", context={"user_name": "Jonathan"}
    )


@app.post("/login", tags=["Auth"])
def login(
    username: str = Form(...), password: str = Form(...), db: Session = Depends(get_db)
):
    user = db.query(models.User).filter(models.User.username == username).first()
    if not user or not auth.verify_password(password, user.hashed_password):
        raise HTTPException(status_code=400, detail="Usuario o contraseña incorrectos")

    return {"id": user.id, "username": user.username, "status": "success"}
