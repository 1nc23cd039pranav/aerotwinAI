import { NextRequest, NextResponse } from "next/server"
import { FMECA_KNOWLEDGE_BASE, getFMECAEntry } from "@/lib/fmeca"

function buildFMECAContext(): string {
  return Object.values(FMECA_KNOWLEDGE_BASE)
    .map(
      (entry) => `
### FAULT: ${entry.faultCode} (${entry.name})
- Severity: ${entry.severity}
- Symptoms:
${entry.symptoms.map((s) => `  * ${s}`).join("\n")}
- Probable Causes:
${entry.probableCauses.map((c) => `  * ${c}`).join("\n")}
- SOP Immediate Action:
  ${entry.immediateAction}
- Diagnosis Checks:
${entry.diagnosisChecks.map((d) => `  * ${d}`).join("\n")}
- Maintenance Follow-up:
${entry.maintenanceFollowUp.map((m) => `  * ${m}`).join("\n")}
- Recommendation / Quick Suggestion:
  ${entry.suggestion}
`
    )
    .join("\n----------------------------------------\n")
}

// -----------------------------------------------------------------------------
// Google Gemini API Call (gemini-2.5-flash / gemini-1.5-flash)
// -----------------------------------------------------------------------------
async function callGoogleGemini(systemPrompt: string, userPrompt: string, apiKey: string): Promise<string> {
  const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-1.5-flash"]
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`
      const payload = {
        contents: [
          {
            role: "user",
            parts: [
              { text: `${systemPrompt}\n\n=== OPERATOR INPUT ===\n${userPrompt}` }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 900,
        }
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      })

      if (res.ok) {
        const json = await res.json()
        const text = json.candidates?.[0]?.content?.parts?.[0]?.text
        if (text) return text
      } else {
        const err = await res.text()
        console.warn(`[Gemini API] ${model} returned error:`, err)
      }
    } catch (e) {
      console.warn(`[Gemini API] Failed calling ${model}:`, e)
    }
  }
  return ""
}

// -----------------------------------------------------------------------------
// Groq API Call (llama-3.3-70b-versatile)
// -----------------------------------------------------------------------------
async function callGroq(systemPrompt: string, userPrompt: string, apiKey: string): Promise<string> {
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        temperature: 0.1,
        max_tokens: 900,
      }),
    })

    if (res.ok) {
      const json = await res.json()
      return json.choices?.[0]?.message?.content || ""
    } else {
      const err = await res.text()
      console.warn("[Groq API] Error:", err)
    }
  } catch (e) {
    console.warn("[Groq API] Exception:", e)
  }
  return ""
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const {
      cht,
      egt,
      rpm,
      oil_pressure,
      vibration,
      active_fault,
      health_score,
      reliability_score,
      mission_status,
      top_reasons,
      user_query,
      provider_preference,
    } = body

    const cleanFault = (active_fault || "NONE").toUpperCase().replace("TRIGGER_", "")
    const fmecaEntry = getFMECAEntry(cleanFault)

    const googleKey = process.env.GOOGLE_API_KEY || ""
    const groqKey = process.env.GROQ_API_KEY || ""
    const targetProvider = provider_preference || process.env.COPILOT_PROVIDER || "gemini"

    // Build strict FMECA-grounded prompt with Explainable AI attribution
    const systemPrompt = `You are the AeroTwin AI Real-Time Flight Diagnostics Copilot for MALE UAV Piston Engines (Rotax 914-class).
STRICT CONSTRAINT: You are strictly grounded ONLY in the static FMECA knowledge base provided below.
If telemetry or fault conditions cannot be diagnosed or resolved using the FMECA knowledge base below, you MUST respond with "insufficient data".
Do not hallucinate external procedures or speculative actions outside this FMECA database.

REQUIRED OUTPUT FORMAT:
You must ALWAYS structure your response in exactly 3 numbered steps in markdown:
1) Immediate action: Urgent operational SOP commands for pilot / ground crew / autonomous flight controller to safeguard the airframe and engine. Include explicit mission recommendation (${mission_status || "CONTINUE"}).
2) Diagnosis checks: Detailed telemetry verification and instrumentation diagnostics based on symptoms, physical residuals, and Explainable AI (XAI) feature attribution.
3) Maintenance follow-up: Post-flight physical inspections, borescope, spectrographic oil analysis (SOAP), and component replacement SOPs.

=== STATIC FMECA KNOWLEDGE BASE ===
${buildFMECAContext()}
`

    // Format Explainable AI reasons into string
    let reasonsText = "None"
    if (Array.isArray(top_reasons) && top_reasons.length > 0) {
      reasonsText = top_reasons.map((r: any) => `${r.reason} (${r.pct}%)`).join(", ")
    }

    const userPrompt = user_query
      ? `Pilot / Flight Engineer Query: "${user_query}"
Telemetry Context:
- Active Injected Mode: ${cleanFault}
- Engine RPM: ${rpm}
- CHT: ${cht} °C | EGT: ${egt} °C
- Lubrication Pressure: ${oil_pressure} psi | Vibration: ${vibration} g
- Dynamic Health Score: ${health_score}% | Mission Reliability: ${reliability_score}% (${mission_status})
- Explainable AI (XAI) Top Attributions: ${reasonsText}`
      : `ANOMALY ALERT & EXPLAINABLE AI DIAGNOSTIC REPORT:
- Active Fault Code: ${cleanFault}
- Engine Health Score: ${health_score}%
- Mission Reliability: ${reliability_score}% [${mission_status}]
- Cylinder Head Temp (CHT): ${cht} °C
- Exhaust Gas Temp (EGT): ${egt} °C
- Engine Speed: ${rpm} RPM
- Oil Pressure: ${oil_pressure} psi
- Vibration Amplitude: ${vibration} g
- Explainable AI Root-Cause Sensor Attributions: ${reasonsText}

Synthesize immediate 3-step action protocol and operational mission recommendation.`

    let responseText = ""
    let activeEngine = "deterministic-fmeca"

    // Primary: Google Gemini if selected or available
    if ((targetProvider === "gemini" || !groqKey) && googleKey) {
      responseText = await callGoogleGemini(systemPrompt, userPrompt, googleKey)
      if (responseText) activeEngine = "Google Gemini"
    }

    // Secondary / Fallback: Groq (Llama 3.3)
    if (!responseText && groqKey) {
      responseText = await callGroq(systemPrompt, userPrompt, groqKey)
      if (responseText) activeEngine = "Groq Llama 3.3"
    }

    // Fallback: If Groq was selected first
    if (!responseText && targetProvider === "groq" && googleKey) {
      responseText = await callGoogleGemini(systemPrompt, userPrompt, googleKey)
      if (responseText) activeEngine = "Google Gemini"
    }

    // Fallback to deterministic FMECA doctrine if external APIs fail or are offline
    if (!responseText) {
      if (cleanFault === "NONE" && !user_query) {
        responseText = `### 1) Immediate action
Continue current reconnaissance sortie. Mission status is nominal (Reliability: ${reliability_score || 100}%). All propulsion thermodynamic parameters and vibrational spectral indices are tracking within certified envelope limits.

### 2) Diagnosis checks
- Verify RPM tracking nominal cruise window (5,200 ±80 RPM)
- Verify CHT (130 ±5 °C) and EGT (720 ±15 °C) thermal equilibrium
- Confirm lubrication oil pressure remains steady at 50 ±2 psi

### 3) Maintenance follow-up
Log sortie telemetry to propulsion health management database. Conduct standard post-flight visual walkaround and check oil sump dipstick level.`
      } else if (fmecaEntry) {
        responseText = `### 1) Immediate action
${fmecaEntry.immediateAction} **Mission Recommendation: ${mission_status || "CAUTION"}**.

### 2) Diagnosis checks
- **Top Sensor Attribution:** ${reasonsText}
${fmecaEntry.diagnosisChecks.map((check, i) => `- **${i + 1}.** ${check}`).join("\n")}

### 3) Maintenance follow-up
${fmecaEntry.maintenanceFollowUp.map((m, i) => `- **${i + 1}.** ${m}`).join("\n")}`
      } else {
        responseText = "insufficient data"
      }
    }

    return NextResponse.json({
      success: true,
      provider: responseText.includes("insufficient data") ? "fmeca-gate" : activeEngine,
      fault: cleanFault,
      markdown: responseText,
    })
  } catch (error: any) {
    console.error("[Copilot API Route] Error:", error)
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process copilot query",
        markdown: "insufficient data",
      },
      { status: 500 }
    )
  }
}
