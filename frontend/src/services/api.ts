const API = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

export type DocumentRecord = {
  document_id: string;
  filename: string;
  total_pages: number;
  total_chunks: number;
};

export type Source = {
  id: number;
  document_id: string;
  page: number;
  chunk_index: number;
};

export type AskResponse = {
  answer: string;
  sources: Source[];
};

async function handleResponse(response: Response) {
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(body?.detail || "Something went wrong");
  }

  return response.json();
}

export async function uploadDocument(
  file: File
): Promise<DocumentRecord> {
  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(`${API}/documents/upload`, {
    method: "POST",
    body: formData,
  });

  return handleResponse(response);
}

export async function askQuestion(
  question: string
): Promise<AskResponse> {
  const response = await fetch(`${API}/chat/ask`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      question,
      top_k: 3,
    }),
  });

  return handleResponse(response);
}
