import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(express.json({ limit: '1mb' }));

interface EquipmentContextItem {
  id: string;
  equipmentCode: string;
  name: string;
  category: string;
  status: string;
  location: string;
  specs: string;
  description: string;
  operatingInstructions: string;
  minBookingMinutes: number;
  maxBookingMinutes: number;
  usageHours: number;
  maintenanceThresholdHours: number;
}

interface BookingContextItem {
  equipmentId: string;
  date: string;
  startTime: string;
  endTime: string;
  status: string;
}

interface ChatMessageInput {
  role: 'user' | 'assistant';
  content: string;
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'LabSync AI Backend' });
});

app.post('/api/ai/assistant', async (req, res) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(503).json({
        error: 'Gemini API key is not configured on the server. Please add GEMINI_API_KEY in Settings > Secrets.',
      });
    }

    const {
      prompt,
      targetDate,
      equipment,
      bookings,
      history,
    } = req.body as {
      prompt?: unknown;
      targetDate?: unknown;
      equipment?: unknown;
      bookings?: unknown;
      history?: unknown;
    };

    if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.trim().length > 2000) {
      return res.status(400).json({
        error: 'Please enter an experiment description between 2 and 2000 characters.',
      });
    }

    const safeEquipment: EquipmentContextItem[] = Array.isArray(equipment)
      ? equipment.slice(0, 50).map((item) => ({
          id: String(item?.id ?? ''),
          equipmentCode: String(item?.equipmentCode ?? ''),
          name: String(item?.name ?? ''),
          category: String(item?.category ?? ''),
          status: String(item?.status ?? ''),
          location: String(item?.location ?? ''),
          specs: String(item?.specs ?? ''),
          description: String(item?.description ?? ''),
          operatingInstructions: String(item?.operatingInstructions ?? ''),
          minBookingMinutes: Number(item?.minBookingMinutes ?? 30),
          maxBookingMinutes: Number(item?.maxBookingMinutes ?? 240),
          usageHours: Number(item?.usageHours ?? 0),
          maintenanceThresholdHours: Number(item?.maintenanceThresholdHours ?? 500),
        }))
      : [];

    const safeBookings: BookingContextItem[] = Array.isArray(bookings)
      ? bookings.slice(0, 120).map((b) => ({
          equipmentId: String(b?.equipmentId ?? ''),
          date: String(b?.date ?? ''),
          startTime: String(b?.startTime ?? ''),
          endTime: String(b?.endTime ?? ''),
          status: String(b?.status ?? ''),
        }))
      : [];

    const safeHistory: ChatMessageInput[] = Array.isArray(history)
      ? history
          .slice(-6)
          .filter(
            (m): m is ChatMessageInput =>
              (m?.role === 'user' || m?.role === 'assistant') && typeof m?.content === 'string'
          )
          .map((m) => ({ role: m.role, content: m.content.slice(0, 800) }))
      : [];

    const safeDate = typeof targetDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(targetDate)
      ? targetDate
      : new Date().toISOString().slice(0, 10);

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const systemInstruction = `You are LabSync Assistant, an intelligent scientific laboratory resource advisor.
Your strict grounding rules:
1. ONLY recommend instruments that explicitly exist in the provided INVENTORY_JSON. Never invent, fabricate, or extrapolate equipment IDs, model names, specifications, or availability.
2. Check each candidate instrument's live status ('Available', 'In Use', 'Under Maintenance', 'Offline') and the BOOKINGS_JSON for the target date (${safeDate}) or upcoming schedule.
3. Explain clearly why each recommended instrument fits the user's experiment using ONLY facts from its description, category, specs, and operatingInstructions.
4. If the best-matching instrument is 'Under Maintenance', 'Offline', or has conflicting Approved/Pending bookings on the requested date/time, explicitly state that and recommend available alternative instruments from INVENTORY_JSON (or joining the Waitlist).
5. Always clearly distinguish AI recommendations from confirmed reservations—remind the researcher that a suggestion is NOT a confirmed booking until submitted and approved.
6. If no instrument in INVENTORY_JSON fits the experiment, honestly state that no matching equipment is currently in the lab inventory and return an empty recommendations array.`;

    const contextPayload = {
      targetDate: safeDate,
      inventoryCount: safeEquipment.length,
      INVENTORY_JSON: safeEquipment,
      BOOKINGS_JSON: safeBookings,
      recentConversation: safeHistory,
      researcherRequest: prompt.trim(),
    };

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: JSON.stringify(contextPayload),
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: {
              type: Type.STRING,
              description: 'Concise scientific assessment of the experiment needs and grounded instrument guidance.',
            },
            recommendations: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  equipmentId: {
                    type: Type.STRING,
                    description: 'Exact id from INVENTORY_JSON.',
                  },
                  equipmentCode: {
                    type: Type.STRING,
                    description: 'Exact equipmentCode from INVENTORY_JSON.',
                  },
                  name: {
                    type: Type.STRING,
                    description: 'Exact instrument name from INVENTORY_JSON.',
                  },
                  suitabilityReason: {
                    type: Type.STRING,
                    description: 'Why this instrument matches the experiment requirements.',
                  },
                  specsMatch: {
                    type: Type.STRING,
                    description: 'Relevant technical specs directly from INVENTORY_JSON.',
                  },
                  availabilitySummary: {
                    type: Type.STRING,
                    description: 'Current status and booked windows from BOOKINGS_JSON for the target date.',
                  },
                  isImmediatelyBookable: {
                    type: Type.BOOLEAN,
                    description: 'True only if status is Available or In Use and open slots exist.',
                  },
                  alternativeNote: {
                    type: Type.STRING,
                    description: 'Alternative timing, waitlist option, or substitute instrument if constrained.',
                  },
                },
                required: [
                  'equipmentId',
                  'equipmentCode',
                  'name',
                  'suitabilityReason',
                  'specsMatch',
                  'availabilitySummary',
                  'isImmediatelyBookable',
                  'alternativeNote',
                ],
              },
            },
            safetyAndPrepNotes: {
              type: Type.STRING,
              description: 'Key preparation or operating instruction notes grounded in INVENTORY_JSON.',
            },
            reservationDisclaimer: {
              type: Type.STRING,
              description: 'Clear distinction that AI suggestions are advisory and require booking submission and approval.',
            },
          },
          required: ['summary', 'recommendations', 'safetyAndPrepNotes', 'reservationDisclaimer'],
        },
      },
    });

    const rawText = (response.text ?? '{}').trim();
    const parsed = JSON.parse(rawText);

    // Filter recommendations strictly against known inventory IDs as a server-side guardrail
    const validIds = new Set(safeEquipment.map((item) => item.id));
    if (Array.isArray(parsed.recommendations)) {
      parsed.recommendations = parsed.recommendations.filter(
        (rec: { equipmentId?: string }) => typeof rec?.equipmentId === 'string' && validIds.has(rec.equipmentId)
      );
    }

    return res.json(parsed);
  } catch (error) {
    console.error('LabSync AI Assistant error:', error);
    const message = error instanceof Error ? error.message : 'Failed to process AI equipment recommendation.';
    const status = message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
      ? 429
      : message.includes('403') || message.includes('PERMISSION_DENIED') || message.includes('API_KEY')
        ? 403
        : 500;
    return res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LabSync AI server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
