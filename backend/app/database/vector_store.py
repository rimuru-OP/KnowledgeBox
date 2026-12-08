import chromadb

client = chromadb.PersistentClient(
    path="./chromadb"
)

collection = client.get_or_create_collection(
    name="knowledgebox",
    metadata={"hnsw:space":"cosine"}
)

def add_documents(
        chunks: list[dict],
        embeddings: list[list[float]],
        document_id: str
):
    ids = [
        f"{document_id}_{i}"
        for i, chunk in enumerate(chunks)
    ]

    collection.upsert(
        ids = ids,
        embeddings=embeddings,
        documents= [chunk["text"] for chunk in chunks],
        metadatas=[
            {
                "document_id": document_id,
                "page" : chunk["page"],
                "chunk_index": chunk["chunk_index"]
            }
            for chunk in chunks
        ]
    )

def search_documents(
        query_embedding: list[float],
        top_k: int = 3
):
    results = collection.query(
        query_embeddings=[query_embedding],
        n_results=top_k
    )

    return results