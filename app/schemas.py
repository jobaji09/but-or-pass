from pydantic import BaseModel, ConfigDict
from typing import Optional, List
from datetime import datetime


# ==========================================
# USER SCHEMAS
# ==========================================
class UserBase(BaseModel):
    username: str


class UserCreate(UserBase):
    pass


class User(UserBase):
    id: int

    # This tells Pydantic to read data even if it's not a standard dict
    # (Crucial for reading directly from SQLAlchemy models)
    model_config = ConfigDict(from_attributes=True)


# ==========================================
# PRODUCT SCHEMAS
# ==========================================
class ProductBase(BaseModel):
    name: str
    category: str


class ProductCreate(ProductBase):
    # Note: image_path is NOT here because the image is uploaded
    # via Form Data, not as part of a JSON payload.
    pass


class Product(ProductBase):
    id: int
    image_path: Optional[str] = None
    created_at: datetime

    model_config = ConfigDict(from_attributes=True)


# El nuevo esquema para la respuesta paginada
class PaginatedProducts(BaseModel):
    items: List[Product]
    page: int


# ==========================================
# REVIEW SCHEMAS (The Offline Core)
# ==========================================
class ReviewBase(BaseModel):
    product_id: int
    user_id: int
    is_liked: bool
    comment: Optional[str] = None


class ReviewCreate(ReviewBase):
    # The mobile app MUST provide the sync_id and the exact time it was created offline
    sync_id: str
    updated_at: datetime


class Review(ReviewBase):
    sync_id: str
    updated_at: datetime

    model_config = ConfigDict(from_attributes=True)


# ==========================================
# AGGREGATE SCHEMAS (For detailed views)
# ==========================================
class ProductWithReviews(Product):
    # When fetching a product, we can also include all its reviews
    reviews: List[Review] = []

    model_config = ConfigDict(from_attributes=True)
