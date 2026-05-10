from sqlalchemy import Column, Integer, String, Boolean, DateTime, ForeignKey
from sqlalchemy.orm import relationship
from .database import Base
from datetime import datetime
import uuid


class User(Base):
    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    username = Column(String, unique=True, index=True)
    hashed_password = Column(String)
    is_active = Column(Boolean, default=True)

    # Relationship: A user can have many reviews
    reviews = relationship("Review", back_populates="author")


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, index=True)
    category = Column(String, index=True)
    image_path = Column(String, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Relationship: A product can have many reviews from different users
    reviews = relationship("Review", back_populates="product")


class Review(Base):
    __tablename__ = "reviews"

    # We use sync_id (UUID string) as the PK to allow offline generation
    sync_id = Column(
        String, primary_key=True, index=True, default=lambda: str(uuid.uuid4())
    )
    product_id = Column(Integer, ForeignKey("products.id"))
    user_id = Column(Integer, ForeignKey("users.id"))

    is_liked = Column(Boolean, nullable=False)
    comment = Column(String, nullable=True)

    # Timestamps are critical for the "last-write-wins" sync logic
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    # Back-references
    author = relationship("User", back_populates="reviews")
    product = relationship("Product", back_populates="reviews")
