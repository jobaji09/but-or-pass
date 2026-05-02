from sqlalchemy.orm import Session
from datetime import datetime
from . import models, schemas

# ==========================================
# USER LOGIC
# ==========================================
def get_user(db: Session, user_id: int):
    return db.query(models.User).filter(models.User.id == user_id).first()

def get_user_by_username(db: Session, username: str):
    return db.query(models.User).filter(models.User.username == username).first()

def create_user(db: Session, user: schemas.UserCreate):
    db_user = models.User(username=user.username)
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

# ==========================================
# PRODUCT LOGIC
# ==========================================
def get_products(db: Session, skip: int = 0, limit: int = 100):
    return db.query(models.Product).offset(skip).limit(limit).all()

def create_product(db: Session, product: schemas.ProductCreate, image_path: str = None):
    # .model_dump() converts the Pydantic model into a dictionary
    db_product = models.Product(**product.model_dump(), image_path=image_path)
    db.add(db_product)
    db.commit()
    db.refresh(db_product)
    return db_product

# ==========================================
# REVIEW / SYNC LOGIC (The Offline Engine)
# ==========================================
def sync_review(db: Session, review: schemas.ReviewCreate):
    """
    This is the core 'Upsert' logic. 
    It checks if a review generated offline already exists in the server.
    """
    # 1. Search by the UUID generated on the phone
    existing_review = db.query(models.Review).filter(models.Review.sync_id == review.sync_id).first()

    if existing_review:
        # 2. Conflict Resolution: "Last-write-wins"
        # Only update if the incoming data is newer than what we have saved
        if review.updated_at > existing_review.updated_at:
            existing_review.is_liked = review.is_liked
            existing_review.comment = review.comment
            existing_review.updated_at = review.updated_at
            
            db.commit()
            db.refresh(existing_review)
        
        return existing_review

    # 3. If it doesn't exist, create it as a new entry
    db_review = models.Review(**review.model_dump())
    db.add(db_review)
    db.commit()
    db.refresh(db_review)
    return db_review

def get_updates_since(db: Session, last_sync: datetime):
    """
    Pulls all reviews that were modified or created after the last sync.
    Used by the phone to download updates from the other user.
    """
    return db.query(models.Review).filter(models.Review.updated_at > last_sync).all()