import { useEffect, useState, useCallback } from 'react';
import * as signalR from '@microsoft/signalr';

export interface ClaimFlag {
  id: string;
  targetText: string;
  status: string;
  severity: string;
  articleStated: string;
  verifiedTruth: string;
  correctionNote?: string;
  sourceName?: string;
  sourceUrl?: string;
}

export interface Assessment {
  contentType?: string;
  overallScore: number;
  claimVerification: number;
  sourceQuality: number;
  supportingEvidence: number;
  contextCompleteness: number;
  headlineAccuracy: number;
  factualConsistency: number;
  reasoningSummary: string;
  inaccuracies: string[];
  claimFlags: ClaimFlag[];
}

export interface Article {
  id: string;
  title: string;
  url: string;
  author?: string;
  publishedAt: string;
  upvotesCount: number;
  downvotesCount: number;
  commentsCount: number;
  imageUrl?: string;
  category?: string;
  isOpinion: boolean;
  accuracyRating?: number;
  perspectiveSummary?: string;
  source: {
    name: string;
    domain: string;
  };
  assessment?: Assessment | null;
}

const BACKEND_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5115';

export function useArticleFeed() {
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState<boolean>(true);

  // Fetch initial feed
  const loadArticles = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(`${BACKEND_URL}/api/articles?sort=new&limit=20`);
      if (res.ok) {
        const data = await res.json();
        setArticles(data.articles || []);
      }
    } catch (err) {
      console.error('Failed to load articles:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadArticles();

    // Configure SignalR connection
    const connection = new signalR.HubConnectionBuilder()
      .withUrl(`${BACKEND_URL}/hubs/articles`, {
        skipNegotiation: false,
        transport: signalR.HttpTransportType.WebSockets | signalR.HttpTransportType.LongPolling
      })
      .withAutomaticReconnect()
      .build();

    // 1. New Article Ingested via GNews
    connection.on('ArticleIngested', (newArticle: any) => {
      setArticles((prev) => {
        if (prev.some((a) => a.id === newArticle.id)) return prev;
        const mappedArticle: Article = {
          id: newArticle.id,
          title: newArticle.title,
          url: newArticle.url,
          publishedAt: newArticle.publishedAt,
          imageUrl: newArticle.imageUrl,
          category: newArticle.category,
          upvotesCount: 0,
          downvotesCount: 0,
          commentsCount: 0,
          isOpinion: false,
          source: {
            name: newArticle.sourceName || 'General',
            domain: ''
          },
          assessment: null
        };
        return [mappedArticle, ...prev];
      });
    });

    // 2. Gemini Analysis Finished -> Live Score Update
    connection.on('ArticleEvaluated', (evalData: any) => {
      setArticles((prev) =>
        prev.map((art) => {
          if (art.id === evalData.articleId) {
            return {
              ...art,
              isOpinion: evalData.isOpinion,
              perspectiveSummary: evalData.perspectiveSummary,
              accuracyRating: evalData.overallScore / 100,
              assessment: {
                contentType: evalData.opinionType,
                overallScore: evalData.overallScore,
                claimVerification: evalData.claimVerificationScore,
                sourceQuality: evalData.sourceQuality,
                supportingEvidence: evalData.supportingEvidence,
                contextCompleteness: evalData.contextCompleteness,
                headlineAccuracy: 0,
                factualConsistency: 0,
                reasoningSummary: evalData.reasoningSummary,
                inaccuracies: [],
                claimFlags: evalData.claimFlags || []
              }
            };
          }
          return art;
        })
      );
    });

    // 3. Live Vote Broadcast
    connection.on('ArticleVoted', (articleId: string, upvotes: number, downvotes: number) => {
      setArticles((prev) =>
        prev.map((art) =>
          art.id === articleId
            ? { ...art, upvotesCount: upvotes, downvotesCount: downvotes }
            : art
        )
      );
    });

    connection.start().catch((err) => console.error('SignalR connection error:', err));

    return () => {
      connection.stop();
    };
  }, [loadArticles]);

  // Vote helper
  const handleVote = async (articleId: string, voteType: 1 | -1 | 0, userId: string) => {
    try {
      await fetch(`${BACKEND_URL}/api/articles/${articleId}/vote`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, voteType })
      });
    } catch (err) {
      console.error('Failed to submit vote:', err);
    }
  };

  return { articles, loading, handleVote, refresh: loadArticles };
}