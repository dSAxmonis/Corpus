/**
 * All the knobs for semantic search live here, so you can tune them in one place.
 *
 * LangChain building blocks used (see services/semantic/*):
 *   Document    -> itemToDocuments()                 (indexer.js)
 *   Splitter    -> RecursiveCharacterTextSplitter    (indexer.js)
 *   Embeddings  -> GoogleGenerativeAIEmbeddings      (embeddings.js)
 *   VectorStore -> MongoDBAtlasVectorSearch          (vectorStore.js)
 *   Retriever   -> similaritySearchVectorWithScore() (vectorStore.js, search.js)
 *
 * Encryption: chunk text is encrypted with the item owner's key before it is
 * stored (models/ItemChunk.js). Only the vectors are readable by MongoDB, so
 * Atlas can search them; the text is decrypted only for the user who owns it.
 */
export const SEMANTIC = {
  // Embeddings
  embeddingModel: process.env.EMBEDDING_MODEL || 'gemini-embedding-001',
  dimensions: 768, // must match numDimensions in the Atlas vector index

  // Vector store: one collection for every chunk (link/note text and PDF pages)
  collectionName: 'itemchunks', // the ItemChunk model's collection
  indexName: 'chunk_vector_index',
  textKey: 'text', // field that holds the (encrypted) chunk text
  embeddingKey: 'embedding', // field that holds the vector

  // Splitter
  chunkSize: 1000, // characters per chunk
  chunkOverlap: 150, // characters shared between neighbouring chunks
  maxItemChars: 20000, // cap per item so one giant page can't create hundreds of chunks

  // Retriever
  // Scores use Atlas's cosine convention, (1 + cos) / 2, between 0 and 1.
  // With gemini-embedding-001, unrelated text sits around 0.72–0.76.
  // A result must clear minScore AND be within relativeWindow of the best hit,
  // so weak matches don't get dumped under a strong one.
  minScore: Number(process.env.SEMANTIC_MIN_SCORE || 0.78),
  relativeWindow: Number(process.env.SEMANTIC_RELATIVE_WINDOW || 0.08),
}
