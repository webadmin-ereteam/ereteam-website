import { readJson } from "@/lib/server/request";
import { fromArea } from "@/lib/operations/traffic";
import { NextRequest, NextResponse } from "next/server";
import { getChatContext } from "@/lib/getChatContext";
import { pages } from "@/lib/siteData";
import { generateChatResponse, ChatMessage, LlmApiError } from "@/lib/services/llmService";
import { logChatExchange } from "@/lib/services/chatLogService";
import { websiteLimit } from "@/lib/website/request-limit";
import { z } from "zod";
import { conversationMessages, MAX_MESSAGE_LENGTH, HISTORY_LIMIT } from "@/lib/website/chat-history";
import { englishPath, localeFromPath, localizedPath } from "@/lib/website/locales";
import { translateText } from "@/lib/website/localize";
import { observabilityChatContext, planningChatContext, storyChatContext } from "@/lib/website/chat-resources";
import { articleChatContext } from "@/lib/website/content-search";
import { getSoroArticles } from "@/lib/soro";
import { getAllSuccessStories } from "@/lib/sanity/queries";

const PAGE_LABELS: Record<string, string> = Object.fromEntries(
  pages.map((p) => [p.path, p.label])
);

const chatRequestSchema = z.object({
  messages: z
    .array(z.object({
      role: z.enum(["user", "assistant"]),
      content: z.string().trim().min(1).max(MAX_MESSAGE_LENGTH),
    }))
    .min(1)
    .max(HISTORY_LIMIT),
  language: z.enum(["tr", "en"]).optional(),
  currentPage: z.string().max(200).optional(),
  sessionId: z.string().trim().min(1).max(100),
});

function recentMessagesWithinBudget(messages: ChatMessage[], maxCharacters = 8_000) {
  const selected: ChatMessage[] = [];
  let characters = 0;

  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const message = messages[index];
    if (characters + message.content.length > maxCharacters && selected.length > 0) break;
    selected.unshift(message);
    characters += message.content.length;
  }

  return selected;
}

export async function serveSiteChat(req: NextRequest, probe = false) {
  let logContext: { sessionId: string; page: string; question: string } | null = null;

  try {
    const payload = chatRequestSchema.safeParse(await readJson(req));
    if (!payload.success) return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });

    const limit = await websiteLimit(req, "chat");
    if (!limit.allowed) {
      return NextResponse.json(
        { error: limit.unavailable ? "Service temporarily unavailable" : "Too many requests. Please try again shortly." },
        { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSeconds) } }
      );
    }

    const apiKey = process.env.GROQ_API_KEY;
    if (!apiKey) {
      console.error("GROQ_API_KEY is not set");
      return NextResponse.json({ error: "API key not configured" }, { status: 500 });
    }

    const { currentPage, sessionId } = payload.data;
    const messages = conversationMessages(payload.data.messages);
    const latestQuestion = [...messages].reverse().find((message) => message.role === "user")?.content;

    if (!latestQuestion) {
      return NextResponse.json({ error: "Invalid chat request" }, { status: 400 });
    }

    logContext = {
      sessionId,
      page: currentPage || "/",
      question: latestQuestion,
    };

    const locale = payload.data.language ?? localeFromPath(currentPage || "/");
    const systemPrompt = await getChatContext(locale);

    const pageLabel = PAGE_LABELS[englishPath(currentPage || "/")];
    const pageContext = pageLabel
      ? `\nCURRENT PAGE: ${translateText(pageLabel, locale)} (${localizedPath(currentPage || "/", locale)}). Default interface language: ${locale}. Follow the user's message language.`
      : "";

    const storyQuestion = englishPath(currentPage || "/").startsWith("/use-cases/") || /case|story|stories|hik[aâ]ye|proje|project|uygulama|implementation/i.test(latestQuestion);
    const [stories, articles] = await Promise.all([
      storyQuestion ? getAllSuccessStories(locale).catch(() => []) : Promise.resolve([]),
      fromArea("chat", () => getSoroArticles()).catch(() => []),
    ]);
    const resourceContext = planningChatContext(latestQuestion, currentPage || "/", locale) + observabilityChatContext(latestQuestion, currentPage || "/", locale) + storyChatContext(latestQuestion, currentPage || "/", locale, stories) + articleChatContext(articles, latestQuestion, englishPath(currentPage || "/"));

    const historyBudget = Math.min(8_000, Math.max(2_000, 24_000 - systemPrompt.length - pageContext.length - resourceContext.length));
    const mappedMessages = recentMessagesWithinBudget(messages.map((m) => ({
      role: m.role,
      content: m.content,
    })), historyBudget);

    const answer = await generateChatResponse(systemPrompt, mappedMessages, apiKey, pageContext + resourceContext, {
      model: process.env.SITE_CHAT_MODEL || "openai/gpt-oss-20b",
      temperature: 0.55,
      maxTokens: 700,
      reasoningEffort: "low",
    });

    // Only change local corporate URLs. Original publications and external links keep their addresses.
    const text = answer.replace(
      /\[(?:See more|Learn more|Daha fazla bilgi)\s*→?\](?=\(\/(?!\/))/gi,
      locale === "tr" ? "[Daha fazla bilgi →]" : "[Learn more →]",
    ).replace(/\]\((\/(?!\/)[^\s)]+)\)/g, (_, href: string) => "](" + localizedPath(href, locale) + ")");

    if (!probe) await logChatExchange({
      ...logContext,
      answer: text,
      status: "Answered",
    });

    return NextResponse.json({ content: text });
  } catch (err: unknown) {
    console.error("Chat API error", err instanceof LlmApiError ? err.status : "unavailable");

    if (logContext && !probe) {
      await logChatExchange({
        ...logContext,
        answer: "",
        status: "Error",
      });
    }

    if (err instanceof LlmApiError && err.status === 429) {
      return NextResponse.json({ error: "Please wait before retrying" }, {
        status: 429, headers: { "Retry-After": String(Math.ceil(err.retryAfterSeconds ?? 60)) },
      });
    }
    return NextResponse.json({ error: "Unable to process the chat request" }, { status: 500 });
  }
}
