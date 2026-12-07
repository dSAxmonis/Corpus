/**
 * All the knobs for semantic search live here, so you can tune them in one place.
 *
 * LangChain building blocks used (see services/semantic/*):
 *   Document  -> itemToDocuments()   (indexer.js)
 *   Splitter  -> RecursiveCharacterTextSplitter (indexer.js)
 *   Embeddings-> GoogleGenerativeAIEmbeddings   (embeddings.js)
 *   VectorStore -> MongoDBAtlasVectorSearch     (vectorStore.js)
 *   Retriever -> similaritySearchWithScore()    (search.js)
 */
export const SEMANTIC = {
  // Embeddings
  embeddingModel: process.env.EMBEDDING_MODEL || 'gemini-embedding-001',
  dimensions: 768, // must match numDimensions in the Atlas vector index

  // Vector store
  collectionName: 'item_chunks',
  indexName: 'item_chunks_vector_index',
  textKey: 'text', // field that holds the chunk text
  embeddingKey: 'embedding', // field that holds the vector

  // Splitter
  chunkSize: 1000, // characters per chunk
  chunkOverlap: 150, // characters shared between neighbouring chunks
  maxItemChars: 20000, // cap per item so one giant page can't create hundreds of chunks

  // Retriever
  // Atlas returns a cosine score between 0 and 1 (1 = identical meaning).
  // 0 = return the nearest matches without a cut-off. Raise it (e.g. 0.7)
  // once you've looked at the scores logged by search.js on your own data.
  minScore: Number(process.env.SEMANTIC_MIN_SCORE || 0),
}
