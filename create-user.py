from app.database import SessionLocal, engine
from app import models, auth


def create_initial_user():
    db = SessionLocal()
    # Verifica si el usuario ya existe
    existing_user = (
        db.query(models.User).filter(models.User.username == "jonathan").first()
    )

    if not existing_user:
        hashed_pw = auth.get_password_hash("tu_password_secreto")
        new_user = models.User(username="jonathan", hashed_password=hashed_pw)
        db.add(new_user)
        db.commit()
        print("✅ Usuario 'jonathan' creado con éxito.")
    else:
        print("⚠️ El usuario ya existe.")
    db.close()


if __name__ == "__main__":
    models.Base.metadata.create_all(bind=engine)
    create_initial_user()
