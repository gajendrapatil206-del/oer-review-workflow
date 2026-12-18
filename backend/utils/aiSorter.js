const { GoogleGenAI } = require("@google/genai");
const officeParser = require("officeparser");

const CATEGORIES = [
  "Computer Science",
  "Mathematics",
  "Physics",
  "Chemistry",
  "Biology",
  "Engineering",
  "Humanities",
  "Business & Economics",
  "General",
];

async function extractText(fileInput) {
  if (!fileInput) return "";
  try {
    const result = await officeParser.parseOffice(fileInput);
    if (typeof result === "string") return result;
    if (result && typeof result.toText === "function") return result.toText();
    if (result && typeof result.to === "function") {
      const converted = await result.to("text");
      return converted?.value || "";
    }
    return "";
  } catch (err) {
    console.warn("Could not extract text from file:", err.message);
    return "";
  }
}

async function classifyContent({ title, subject, description, fileBuffer }) {
  const fallback = {
    aiCategory: subject || "General",
    aiLevel: "Intermediate",
    aiTags: [],
    aiSummary: "",
  };

  if (!process.env.GEMINI_API_KEY) {
    console.warn("GEMINI_API_KEY is missing in .env; using fallback sorting.");
    return fallback;
  }

  try {
    const rawText = await extractText(fileBuffer);
    const snippet = rawText.replace(/\s+/g, " ").trim().slice(0, 4000);

    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    const prompt = `You are an educational librarian sorting Open Educational Resources.
Analyze the resource below and return ONLY valid JSON with these exact keys:
- "aiCategory": pick ONE from ${JSON.stringify(CATEGORIES)}
- "aiLevel": pick ONE from ["Beginner", "Intermediate", "Advanced"]
- "aiTags": array of 3 to 5 short topic keywords
- "aiSummary": 1 to 2 sentence plain summary of the material

Title: ${title}
Contributor Subject: ${subject}
Description: ${description}
Extracted Document Text: ${snippet || "(No document text extracted)"}`;

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash-lite",
      contents: prompt,
      config: { responseMimeType: "application/json" },
    });

    const parsed = JSON.parse(response.text);
    return {
      aiCategory: CATEGORIES.includes(parsed.aiCategory)
        ? parsed.aiCategory
        : fallback.aiCategory,
      aiLevel: ["Beginner", "Intermediate", "Advanced"].includes(parsed.aiLevel)
        ? parsed.aiLevel
        : "Intermediate",
      aiTags: Array.isArray(parsed.aiTags) ? parsed.aiTags.slice(0, 5) : [],
      aiSummary: typeof parsed.aiSummary === "string" ? parsed.aiSummary : "",
    };
  } catch (err) {
    console.error("Gemini sorting error:", err.message);
    return fallback;
  }
}

module.exports = { classifyContent };
