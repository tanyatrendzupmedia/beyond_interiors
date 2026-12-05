const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 20000;

export class AiServiceError extends Error {
  constructor(message, statusCode = 500, code = "AI_ERROR") {
    super(message);
    this.name = "AiServiceError";
    this.statusCode = statusCode;
    this.code = code;
  }
}

/**
 * Calls the Gemini REST API using native fetch with timeout and error mapping.
 */
const callGemini = async ({
  systemInstruction,
  contents,
  responseMimeType = "text/plain",
  temperature = 0.3,
}) => {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;

  if (!apiKey) {
    throw new AiServiceError(
      "BEYOND AI is not configured yet. Please add GEMINI_API_KEY to backend/.env.",
      503,
      "GEMINI_NOT_CONFIGURED"
    );
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    model
  )}:generateContent?key=${encodeURIComponent(apiKey)}`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: systemInstruction }],
        },
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: 1024,
          responseMimeType,
        },
      }),
      signal: controller.signal,
    });

    const data = await response.json().catch(() => null);

    if (!response.ok) {
      const apiMsg = data?.error?.message || `Gemini API error (${response.status})`;

      if (response.status === 400 || response.status === 401 || response.status === 403) {
        throw new AiServiceError(
          "BEYOND AI authentication failed. Please verify GEMINI_API_KEY and GEMINI_MODEL in backend/.env.",
          502,
          "GEMINI_AUTH_ERROR"
        );
      }

      if (response.status === 429) {
        throw new AiServiceError(
          "BEYOND AI is experiencing high demand right now. Please try again in a few moments.",
          429,
          "GEMINI_QUOTA_EXCEEDED"
        );
      }

      throw new AiServiceError(
        `BEYOND AI could not process your request right now (${apiMsg}).`,
        502,
        "GEMINI_API_ERROR"
      );
    }

    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((part) => part.text || "")
        .join("")
        .trim() || "";

    if (!text) {
      throw new AiServiceError(
        "BEYOND AI returned an empty response. Please try rephrasing your question.",
        502,
        "GEMINI_EMPTY_RESPONSE"
      );
    }

    return text;
  } catch (error) {
    if (error instanceof AiServiceError) {
      throw error;
    }
    if (error.name === "AbortError") {
      throw new AiServiceError(
        "BEYOND AI timed out while thinking. Please try again.",
        504,
        "GEMINI_TIMEOUT"
      );
    }
    throw new AiServiceError(
      "Unable to reach BEYOND AI right now. Please check your connection and try again.",
      502,
      "GEMINI_NETWORK_ERROR"
    );
  } finally {
    clearTimeout(timeoutId);
  }
};

const formatHistoryForGemini = (history = []) =>
  history.map((item) => ({
    role: item.role === "assistant" ? "model" : "user",
    parts: [{ text: item.content }],
  }));

const safeJsonParse = (rawText) => {
  try {
    return JSON.parse(rawText);
  } catch {
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned);
  }
};

/**
 * Step 1: Extract structured intent, language, and shopping/tracking filters
 * from English or Hinglish queries (with typo & follow-up tolerance).
 */
export const analyzeUserQuery = async ({
  message,
  history = [],
  categories = [],
  subcategories = [],
}) => {
  const categoryNames = categories.map((c) => c.name).join(", ");
  const subcategoryNames = subcategories.map((s) => s.name).join(", ");

  const systemInstruction = `You are the NLU query parser for BEYOND AI, the shopping & interior design assistant for BEYOND INTERIORS (an Indian luxury home decor, furniture, lighting, curtains, flooring, wallpapers, wall panels, rugs, modular kitchen, and bathroom products store, prices in INR ₹).

Understand English, Hinglish (Hindi written in Latin script like "living room ke liye sofa dikhao", "20k ke andar curtains", "mera order kahan pahuncha", "parda", "lakdi", "chandelier"), typos ("soffa", "curten", "bedsheet", "liting"), synonyms, incomplete queries, and follow-ups based on conversation history.

Available Store Categories: ${categoryNames || "Furniture, Lighting, Curtains & Blinds, Wallpapers, Wall Panels, Flooring, Rugs & Carpets, Home Decor, Modular Kitchen, Bathroom Products"}
Available Subcategories: ${subcategoryNames || "None"}

Return ONLY valid JSON with this exact schema:
{
  "intent": "product_search" | "product_detail_compare" | "room_design" | "order_tracking" | "installation_query" | "greeting_general" | "clarification_out_of_scope",
  "language": "en" | "hinglish",
  "filters": {
    "category": string | null,
    "subcategory": string | null,
    "room": string | null,
    "minBudget": number | null,
    "maxBudget": number | null,
    "material": string | null,
    "color": string | null,
    "size": string | null,
    "style": string | null,
    "keywords": string[],
    "productNames": string[]
  },
  "orderNumber": string | null,
  "bookingNumber": string | null,
  "isPersonalBookingQuery": boolean
}

Rules:
- Convert Indian budget terms to INR numbers ("20k" -> 20000, "50 hazaar" -> 50000, "1.5 lakh" -> 150000).
- Resolve follow-up context from history (e.g. if user previously asked for sofas and now says "under 40000" or "in velvet", keep category/keywords from context).
- Correct typos in "keywords" (e.g., "soffa" -> ["sofa"], "parda" -> ["curtain", "curtains"]).
- For "order_tracking", extract any order code like "BI-ORD-..." into "orderNumber".
- For "installation_query", set "isPersonalBookingQuery": true if asking about their own booking status/schedule/tracking, false if asking generally about installation services/pricing.
- Keep "keywords" concise (1-4 meaningful English terms).`;

  const contents = [
    ...formatHistoryForGemini(history),
    { role: "user", parts: [{ text: message }] },
  ];

  const raw = await callGemini({
    systemInstruction,
    contents,
    responseMimeType: "application/json",
    temperature: 0.1,
  });

  try {
    const parsed = safeJsonParse(raw);
    return {
      intent: parsed.intent || "product_search",
      language: parsed.language === "hinglish" ? "hinglish" : "en",
      filters: {
        category: parsed.filters?.category || null,
        subcategory: parsed.filters?.subcategory || null,
        room: parsed.filters?.room || null,
        minBudget:
          typeof parsed.filters?.minBudget === "number" ? parsed.filters.minBudget : null,
        maxBudget:
          typeof parsed.filters?.maxBudget === "number" ? parsed.filters.maxBudget : null,
        material: parsed.filters?.material || null,
        color: parsed.filters?.color || null,
        size: parsed.filters?.size || null,
        style: parsed.filters?.style || null,
        keywords: Array.isArray(parsed.filters?.keywords)
          ? parsed.filters.keywords.filter((k) => typeof k === "string" && k.trim()).slice(0, 6)
          : [],
        productNames: Array.isArray(parsed.filters?.productNames)
          ? parsed.filters.productNames.filter((k) => typeof k === "string" && k.trim()).slice(0, 4)
          : [],
      },
      orderNumber: typeof parsed.orderNumber === "string" ? parsed.orderNumber.trim() : null,
      bookingNumber:
        typeof parsed.bookingNumber === "string" ? parsed.bookingNumber.trim() : null,
      isPersonalBookingQuery: Boolean(parsed.isPersonalBookingQuery),
    };
  } catch {
    return {
      intent: "product_search",
      language: "en",
      filters: {
        category: null,
        subcategory: null,
        room: null,
        minBudget: null,
        maxBudget: null,
        material: null,
        color: null,
        size: null,
        style: null,
        keywords: message
          .split(/\s+/)
          .filter((w) => w.length > 2)
          .slice(0, 4),
        productNames: [],
      },
      orderNumber: null,
      bookingNumber: null,
      isPersonalBookingQuery: false,
    };
  }
};

/**
 * Step 2: Generate a grounded, natural response using ONLY real MongoDB data.
 */
export const generateGroundedResponse = async ({
  message,
  history = [],
  analysis,
  dbContext,
}) => {
  const systemInstruction = `You are BEYOND AI, the warm, knowledgeable interior design & shopping concierge for BEYOND INTERIORS.

CRITICAL GROUNDING RULES:
1. You must ONLY reference products, prices (in ₹ INR), stock quantities, categories, orders, and installation bookings provided in the VERIFIED_DATABASE_CONTEXT below.
2. NEVER invent, guess, or hallucinate any product name, price, stock status, order status, or booking status.
3. If VERIFIED_DATABASE_CONTEXT.products is empty for a product query, honestly tell the user no exact matching products were found in the catalog right now, and suggest broadening their budget/filters or exploring available categories.
4. If VERIFIED_DATABASE_CONTEXT.authRequired is true, politely tell the user to log in to their Beyond Interiors account to view their private order or installation details.
5. Match the user's language naturally: if they write in Hinglish, reply in friendly Hinglish; if in English, reply in clear, refined English.
6. For room design, colour, material, or style questions, give concise, practical interior design advice and tie it to the real matching products in VERIFIED_DATABASE_CONTEXT.products (if any).
7. Keep responses concise (2-5 short sentences or clean bullet points). Do not repeat raw JSON or internal IDs.

Return ONLY valid JSON:
{
  "reply": string,
  "suggestedFollowUps": string[]
}
Where "suggestedFollowUps" has 2-3 short, helpful next questions the user could tap.`;

  const contextPayload = JSON.stringify(dbContext);
  const contents = [
    ...formatHistoryForGemini(history),
    {
      role: "user",
      parts: [
        {
          text: `USER_MESSAGE: ${message}\n\nDETECTED_INTENT: ${analysis.intent}\nLANGUAGE: ${analysis.language}\n\nVERIFIED_DATABASE_CONTEXT:\n${contextPayload}`,
        },
      ],
    },
  ];

  const raw = await callGemini({
    systemInstruction,
    contents,
    responseMimeType: "application/json",
    temperature: 0.4,
  });

  try {
    const parsed = safeJsonParse(raw);
    return {
      reply:
        typeof parsed.reply === "string" && parsed.reply.trim()
          ? parsed.reply.trim()
          : "Here is what I found for you from Beyond Interiors.",
      suggestedFollowUps: Array.isArray(parsed.suggestedFollowUps)
        ? parsed.suggestedFollowUps
            .filter((q) => typeof q === "string" && q.trim())
            .slice(0, 3)
        : [],
    };
  } catch {
    return {
      reply: raw,
      suggestedFollowUps: [],
    };
  }
};

export default {
  AiServiceError,
  analyzeUserQuery,
  generateGroundedResponse,
};
