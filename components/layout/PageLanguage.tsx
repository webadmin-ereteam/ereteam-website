"use client";

import { createContext, useContext, useLayoutEffect, useState, type ReactNode } from "react";
import { localeFromPath, type SiteLocale } from "@/lib/website/locales";

type Article = { path: string; language: SiteLocale };
const CurrentArticle = createContext<Article | undefined>(undefined);
const UpdateArticle = createContext<(article: Article) => void>(() => {});

export function PageLanguage({ initial, children }: { initial?: Article; children: ReactNode }) {
  const [article, setArticle] = useState(initial);
  return <UpdateArticle.Provider value={setArticle}>
    <CurrentArticle.Provider value={article}>{children}</CurrentArticle.Provider>
  </UpdateArticle.Provider>;
}

// App Router keeps the root layout on client navigation.
export function ArticleLanguage({ path, language }: Article) {
  const update = useContext(UpdateArticle);
  useLayoutEffect(() => { update({ path, language }); }, [path, language, update]);
  return null;
}

export function usePageLanguage(path: string): SiteLocale {
  const article = useContext(CurrentArticle);
  return article?.path === path ? article.language : localeFromPath(path);
}
