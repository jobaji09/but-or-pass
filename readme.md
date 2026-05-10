# Buy or Pass (MVP)
A lightweight, personal product ranking application designed to help users decide whether to repurchase or rewatch items (snacks, movies, household products, etc.) based on previous experiences.

## 1. Project Vision
- Problem: Forgetting if a specific product was good or bad, leading to wasted money on poor purchases or missing out on great ones.
- Solution: A "local-first" mobile web app to quickly log consumption experiences with a simple binary verdict: Like or Dislike.
- Target Audience: Two specific users sharing a private database.
## 2. Core Features (MVP)

- Binary Rating: Simple "Like/Dislike" system to reduce friction.
- Product Catalog: Searchable list of products categorized by type (e.g., Snacks, Cinema, Drinks).
- Image Capture: Ability to take and upload photos of products directly from the phone's camera.
- Offline Mode: Users can browse and create reviews without an internet connection (crucial for grocery stores with poor signal).
- Data Synchronization: Automatic "handshake" between the mobile device and the local server when connection is restored.
## 3. Technical Requirements
### Functional Requirements
- RF1 - Product Management: Create and search products by name or category.
- RF2 - Binary Reviews: Assign a "Like" or "Dislike" status to a product.
- RF3 - User Identification: Basic profile selection to differentiate between the two users.
- RF4 - Automated Image Optimization:
  - Max dimensions: 800x800px (aspect ratio preserved).
  - Format: WebP or compressed JPEG.
  - Metadata stripping (EXIF removal) for privacy and size.
### Non-Functional Requirements
- Portability: Must run as a Progressive Web App (PWA) to be accessible on mobile browsers.
- Infrastructure: Self-hosted on a local server (Raspberry Pi) using Docker.
- Persistence: Relational database with automated backups.
- Concurrency: "Last-write-wins" conflict resolution for simultaneous offline edits.
- Offline Strategy: The app follows an "Offline-First" pattern for reviews. All ratings are committed to IndexedDB via Dexie.js immediately. A Background Sync process (or manual trigger) pushes pending reviews to the /sync/push endpoint once a network connection is detected. New product creation requires an active connection to ensure the Pillow image optimization pipeline is executed on the server.

## 4. Technical Stack
- Backend: Python 3.10+ with FastAPI.
- Image Processing: Pillow (PIL).
- Database: SQLite (Initial MVP) or PostgreSQL.- Frontend: HTML5 / JavaScript (PWA / Service Workers).
- Documentation: Automatic via Swagger UI (available at /docs).

## 5. Database Schema (Draft)
|Table|Fields|
| ----------- | ----------- |
|Products|"id, name, category, image_path, created_at"|
|Users|"id, user_name"|
|Reviews|"sync_id (UUID), product_id, user_id, is_liked (Bool), comment, updated_at"|

## 6. API Endpoints
### Inventory
- GET /products - List and filter products.
- POST /products - Create new product (Multi-part form with Image).
### Ranking & Sync
- POST /reviews - Submit a new rating.
- GET /sync/check - Check server timestamp.
- POST /sync/push - Upload offline reviews batch.
- GET /sync/pull - Download updates since last timestamp.
## 7. How to Run (Development)
1. Install dependencies: pip install -r requirements.txt
2. Run the server: uvicorn main:app --reload
3. Access Documentation: http://localhost:8000/docs

## 8. Project Structure
```text
buy-or-pass/
├── app/                # Backend - FastAPI application logic
│   ├── __init__.py
│   ├── main.py         # Entry point & API routes
│   ├── database.py     # SQLite connection & session setup
│   ├── models.py       # SQL Alchemy / Database models
│   ├── schemas.py      # Pydantic models (Data validation)
│   ├── crud.py         # Create, Read, Update, Delete logic
│   └── utils.py        # Image processing (Pillow) & Helpers
├── static/             # Frontend - PWA assets (served by FastAPI)
│   ├── index.html      # Main app interface
│   ├── styles.css      # Custom styling
│   ├── js/
│   │   ├── app.js      # Main logic & API calls
│   │   └── db-store.js # IndexedDB / Local storage logic
│   ├── sw.js           # Service Worker (Offline & Cache)
│   ├── manifest.json   # PWA configuration
│   └── uploads/        # Processed product images (Git ignored)
├── docker-compose.yml  # Orchestration for Raspberry Pi
├── Dockerfile          # Container definition
├── requirements.txt    # Python dependencies
└── README.md           # Project documentation
```