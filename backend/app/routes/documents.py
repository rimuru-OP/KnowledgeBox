import uuid
from app.services.chunker import chunk_document
from app.services.embeddings import generate_embeddings
from app.database.vector_store import add_documents
from fastapi import APIRouter, UploadFile, File, HTTPException
from app.services.parser import extract_text_from_pdf

router = APIRouter(prefix="/documents", tags=["Documents"])

MAX_FILE_SIZE = 10 * 1024 * 1024

@router.post("/upload")
async def upload_document(file: UploadFile = File(...)):
    
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Only PDF files are supported"
        )

    file_bytes = await file.read()
    if len(file_bytes) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=413,
            detail="File too large"
        )
    if not file_bytes:
        raise HTTPException(
            status_code=400,
            detail="Empty file"
        )

    try:
        pages = extract_text_from_pdf(file_bytes)
    except Exception:
        raise HTTPException(
            status_code=400,
            detail="Could not process PDF"
        )
    chunks = chunk_document(pages)

    embeddings = generate_embeddings(
        [chunk["text"] for chunk in chunks]
    )

    document_id = str(uuid.uuid4())

    add_documents(
        chunks=chunks,
        embeddings=embeddings,
        document_id=document_id
    )

    return {
        "filename": file.filename,
        "total_pages": len(pages),
        "pages": pages,
        "document_id": document_id,
        "filename": file.filename,
        "total_pages": len(pages),
        "total_chunks": len(chunks)

    }
