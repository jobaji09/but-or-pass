from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# 1. Define the SQLite database file location
SQLALCHEMY_DATABASE_URL = "sqlite:///./buy_or_pass.db"

# 2. Create the Engine
# 'check_same_thread': False is required ONLY for SQLite 
# because FastAPI uses multiple threads per request.
engine = create_engine(
    SQLALCHEMY_DATABASE_URL, connect_args={"check_same_thread": False}
)

# 3. Create a Session factory
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# 4. Create the Base class for our models to inherit from
Base = declarative_base()

# 5. Dependency to get the DB session in our FastAPI routes
def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()