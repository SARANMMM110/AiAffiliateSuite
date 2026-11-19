import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { Sparkles } from "lucide-react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/studio/empty-state";
import { LoadingBlock } from "@/components/studio/loading-block";
import { PageHeader } from "@/components/studio/page-header";
import { InstantPageModal } from "@/components/pages/instant-page-modal";
import { ApiClientError } from "@/services/api";
import * as pagesApi from "@/services/pages";

const INSTANT_PAGE_CREDIT_COST = 2;

export function PagesLibraryPage() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [error, setError] = useState<string | null>(null);
  const [instantError, setInstantError] = useState<string | null>(null);
  const [notes, setNotes] = useState<string[] | null>(null);
  const [productUrl, setProductUrl] = useState("");
  const [affiliateLink, setAffiliateLink] = useState("");
  const [instantOpen, setInstantOpen] = useState(false);

  const pages = useQuery({
    queryKey: ["pages"],
    queryFn: () => pagesApi.listPages(),
  });

  const createMutation = useMutation({
    mutationFn: () => pagesApi.createPage({ title: "Untitled Page" }),
    onSuccess: (data) => {
      void qc.invalidateQueries({ queryKey: ["pages"] });
      navigate(`/app/pages/${data.page.id}`);
    },
    onError: (err) =>
      setError(err instanceof ApiClientError ? err.message : "Create failed"),
  });

  const instantMutation = useMutation({
    mutationFn: () =>
      pagesApi.createInstantPage({ productUrl, affiliateLink }),
    onSuccess: (data) => {
      setNotes(data.notes);
      setInstantOpen(false);
      setProductUrl("");
      setAffiliateLink("");
      setInstantError(null);
      void qc.invalidateQueries({ queryKey: ["pages"] });
      void qc.invalidateQueries({ queryKey: ["credits"] });
      navigate(`/app/pages/${data.page.id}`);
    },
    onError: (err) =>
      setInstantError(
        err instanceof ApiClientError ? err.message : "Instant page failed",
      ),
  });

  const cloneMutation = useMutation({
    mutationFn: (id: string) => pagesApi.clonePage(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pages"] }),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => pagesApi.deletePage(id),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["pages"] }),
  });

  return (
    <div className="grid gap-6">
      <PageHeader
        eyebrow="Pages"
        title="Page library"
        titleAs="h2"
        description="Draft, generate, and publish pages."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              data-testid="open-instant-page"
              onClick={() => {
                setInstantError(null);
                setInstantOpen(true);
              }}
            >
              <Sparkles className="h-4 w-4" />
              Instant Page
            </Button>
            <Button
              onClick={() => createMutation.mutate()}
              loading={createMutation.isPending}
            >
              New page
            </Button>
          </div>
        }
      />

      {error ? <Alert tone="error">{error}</Alert> : null}
      {notes ? <Alert tone="info">{notes.join(" ")}</Alert> : null}

      <div className="grid gap-4">
        {pages.isLoading ? <LoadingBlock label="Loading pages…" rows={2} /> : null}
        {pages.data?.items.length === 0 ? (
          <EmptyState
            title="No pages yet"
            description="Create a blank draft or generate an Instant Page."
          />
        ) : null}
        {pages.data?.items.map((page) => (
          <Card
            key={page.id}
            className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
          >
            <div>
              <p className="font-semibold">{page.title}</p>
              <p className="text-sm text-ink-soft">
                {page.status} · updated{" "}
                {new Date(page.updatedAt).toLocaleString()}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link to={`/app/pages/${page.id}`}>
                <Button variant="secondary">Edit</Button>
              </Link>
              {page.wordpressUrl ? (
                <a href={page.wordpressUrl} target="_blank" rel="noreferrer">
                  <Button variant="ghost">WordPress</Button>
                </a>
              ) : null}
              {page.status !== "ARCHIVED" ? (
                <Link to={`/p/${page.publicId}`} target="_blank">
                  <Button variant="ghost">
                    {page.status === "PUBLISHED" ? "View" : "Preview"}
                  </Button>
                </Link>
              ) : null}
              <Button
                variant="ghost"
                onClick={() => cloneMutation.mutate(page.id)}
              >
                Clone
              </Button>
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm("Delete this page?")) {
                    deleteMutation.mutate(page.id);
                  }
                }}
              >
                Delete
              </Button>
            </div>
          </Card>
        ))}
      </div>

      <InstantPageModal
        open={instantOpen}
        productUrl={productUrl}
        affiliateLink={affiliateLink}
        loading={instantMutation.isPending}
        creditCost={INSTANT_PAGE_CREDIT_COST}
        error={instantError}
        onClose={() => {
          if (instantMutation.isPending) return;
          setInstantOpen(false);
          setInstantError(null);
        }}
        onProductUrlChange={setProductUrl}
        onAffiliateLinkChange={setAffiliateLink}
        onGenerate={() => {
          setInstantError(null);
          instantMutation.mutate();
        }}
      />
    </div>
  );
}
