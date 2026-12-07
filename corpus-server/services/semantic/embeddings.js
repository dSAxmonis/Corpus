import { Embeddings } from '@langchain/core/embeddings'
import { GoogleGenerativeAIEmbeddings } from '@langchain/google-genai'
import { SEMANTIC } from './config.js'

/**
 * EMBEDDINGS = turning text into a list of numbers (a vector).
 * Texts with similar meaning end up with vectors that point in a similar direction.
 *
 * Gemini gives better results when it knows *why* you are embedding:
 *   - RETRIEVAL_DOCUMENT: text we store (your saved items)
 *   - RETRIEVAL_QUERY:    text we search with (what you type)
 *
 * LangChain's GoogleGenerativeAIEmbeddings takes a single taskType, but a vector store
 * calls embedDocuments() when saving and embedQuery() when searching. So we
 * make a tiny Embeddings class that sends each call to the right Gemini instance.
 * This is also how you'd write your own LangChain integration: extend the
 * base `Embeddings` class and implement those two methods.
 */
class GeminiRetrievalEmbeddings extends Embeddings {
  constructor() {
    super({})
    const apiKey = process.env.GEMINI_API_KEY
    if (!apiKey) throw new Error('[semantic] GEMINI_API_KEY is not set')

    const common = {
      apiKey,
      model: SEMANTIC.embeddingModel,
      outputDimensionality: SEMANTIC.dimensions,
    }
    this.documentEmbedder = new GoogleGenerativeAIEmbeddings({ ...common, taskType: 'RETRIEVAL_DOCUMENT' })
    this.queryEmbedder = new GoogleGenerativeAIEmbeddings({ ...common, taskType: 'RETRIEVAL_QUERY' })
  }

  async embedDocuments(texts) {
    const vectors = await this.documentEmbedder.embedDocuments(texts)
    // Watch out: if a Gemini batch call fails, LangChain returns [] for those texts
    // instead of throwing. Saving empty vectors would quietly break search
    // (the old code had the same kind of silent failure), so we fail loudly.
    vectors.forEach(assertVector)
    return vectors
  }

  async embedQuery(text) {
    const vector = await this.queryEmbedder.embedQuery(text)
    assertVector(vector)
    return vector
  }
}

function assertVector(vector) {
  if (!Array.isArray(vector) || vector.length !== SEMANTIC.dimensions) {
    throw new Error(
      `[semantic] Gemini returned an embedding of length ${vector?.length ?? 0}, expected ${SEMANTIC.dimensions}. ` +
      'Check GEMINI_API_KEY, the model name, and your rate limits.'
    )
  }
}

let instance = null

/** True when an embeddings provider is available (a Gemini key, or a test double). */
export const embeddingsConfigured = () => Boolean(instance || process.env.GEMINI_API_KEY)

export function getEmbeddings() {
  if (!instance) instance = new GeminiRetrievalEmbeddings()
  return instance
}

/**
 * Tests swap in a fake Embeddings object (same two methods) so they run
 * offline with predictable vectors. Pass null to go back to Gemini.
 */
export function setEmbeddingsForTests(fake) {
  instance = fake
}
