from app.services.embeddings import generate_embeddings
from app.database.vector_store import search_documents


def retrieve_context(query: str, top_k: int = 3):

    query_embedding = generate_embeddings([query])[0]

    results = search_documents(
        query_embedding=query_embedding,
        top_k=top_k
    )

    retrieved_chunks = []

    if results["documents"]:
        for i, text in enumerate(results["documents"][0]):

            retrieved_chunks.append({
                "text": text,
                "metadata": results["metadatas"][0][i],
                "distance": results["distances"][0][i]
            })

    return retrieved_chunks
