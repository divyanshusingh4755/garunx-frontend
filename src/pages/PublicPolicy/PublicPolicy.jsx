import React, { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { ArrowLeft, FileText, ShieldCheck, RefreshCw, AlertCircle } from "lucide-react";
import { Header, Footer } from "../Homepage/Homepage";
import { mergeHomepageContent } from "../Homepage/homepageContent";
import defaultHomepageContent from "../Homepage/defaultHomepageContent.json";
import homeStyles from "../Homepage/homepage.module.css";
import { getHomepage } from "../../services/homepageServices";
import { getPublicPolicy } from "../../services/publicPolicyServices";
import { PUBLIC_POLICIES } from "./policyConfig";
import PolicyContent from "./PolicyContent";
import styles from "./publicPolicy.module.css";

function publishedDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata",
  }).format(date);
}

export default function PublicPolicy({ policy }) {
  const homepage = useQuery({
    queryKey: ["public-homepage"],
    queryFn: ({ signal }) => getHomepage(signal),
    staleTime: 5 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const query = useQuery({
    queryKey: ["public-policy", policy.type, "User"],
    queryFn: ({ signal }) => getPublicPolicy(policy.type, signal),
    staleTime: 0,
    gcTime: 0,
    refetchOnMount: "always",
    retry: false,
  });
  const { header, footer } = mergeHomepageContent(
    defaultHomepageContent, homepage.data?.content ?? homepage.data,
  );
  const data = !query.isError && query.data ? query.data : null;
  const title = data?.title || policy.label;
  const date = publishedDate(data?.publishedAt);
  const missing = query.error?.response?.status === 404;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: "instant" });
  }, [policy.type]);
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | Garunx`;
    return () => { document.title = previous; };
  }, [title]);

  return (
    <div className={`${homeStyles.page} ${styles.page}`}>
      <Header data={header} fromPolicy />
      <main className={styles.main}>
        <section className={styles.hero} aria-labelledby="policy-title">
          <div className={styles.heroInner}>
            <Link to="/" className={styles.back}><ArrowLeft size={18} aria-hidden="true" /> Back to home</Link>
            <div className={styles.eyebrow}><ShieldCheck size={19} aria-hidden="true" /> Garunx policies</div>
            <h1 id="policy-title">{title}</h1>
            {data && (date || data.version != null) && (
              <div className={styles.metadata}>
                {date && <span>Published {date}</span>}
                {date && data.version != null && <span aria-hidden="true">·</span>}
                {data.version != null && <span>Version {data.version}</span>}
              </div>
            )}
          </div>
        </section>
        <div className={styles.layout}>
          <aside className={styles.sidebar}>
            <nav aria-label="Policy navigation" className={styles.navigation}>
              {PUBLIC_POLICIES.map((item) => (
                <Link key={item.type} to={item.href}
                  aria-current={item.type === policy.type ? "page" : undefined}>
                  <FileText size={19} aria-hidden="true" /> <span>{item.label}</span>
                </Link>
              ))}
            </nav>
          </aside>
          <article className={styles.document} aria-labelledby="policy-title" aria-busy={query.isFetching}>
            {query.isPending ? (
              <div className={styles.state} role="status">
                <RefreshCw size={28} className={styles.spinner} aria-hidden="true" />
                <p>Loading policy…</p>
              </div>
            ) : query.isError || !data ? (
              <div className={styles.state} role="status">
                <AlertCircle size={30} aria-hidden="true" />
                <h2>{missing ? "Policy not available" : "Unable to load this policy"}</h2>
                <p>{missing ? "No active version of this policy is available at the moment." : "Please try again in a moment."}</p>
                <button className={homeStyles.button} onClick={() => query.refetch()} disabled={query.isFetching} type="button">
                  {query.isFetching ? "Retrying…" : "Try again"}
                </button>
              </div>
            ) : (
              <div className={styles.prose}>
                <PolicyContent content={data.content} />
              </div>
            )}
          </article>
        </div>
      </main>
      <Footer data={footer} fromPolicy />
    </div>
  );
}
