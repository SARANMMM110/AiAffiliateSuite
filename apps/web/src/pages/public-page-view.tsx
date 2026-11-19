import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { useParams } from "react-router-dom";
import { PageRenderer } from "@/components/pages/page-renderer";
import { getPublicPage } from "@/services/pages";

export function PublicPageView() {
  const { publicId } = useParams();
  const page = useQuery({
    queryKey: ["public-page", publicId],
    queryFn: () => getPublicPage(publicId!),
    enabled: Boolean(publicId),
  });

  useEffect(() => {
    if (page.data?.page.title) {
      document.title = page.data.page.title;
    }
  }, [page.data?.page.title]);

  if (page.isLoading) {
    return (
      <div className="grid min-h-screen place-items-center text-ink-soft">
        Loading page…
      </div>
    );
  }

  if (page.isError || !page.data) {
    return (
      <div className="grid min-h-screen place-items-center p-6 text-center">
        <div>
          <h1 className="font-display text-3xl">Page unavailable</h1>
          <p className="mt-2 text-ink-soft">
            This page is private, unpublished, or does not exist.
          </p>
        </div>
      </div>
    );
  }

  const isPreview = Boolean(page.data.page.preview);

  return (
    <div>
      {isPreview ? (
        <div
          className="border-b border-amber-200 bg-amber-50 px-4 py-2 text-center text-sm text-amber-950"
          data-testid="draft-preview-banner"
        >
          Draft preview — only you can see this. Publish the page to make it
          public.
        </div>
      ) : null}
      <PageRenderer
        document={page.data.page.document}
        enableOptInSubmit={!isPreview}
      />
    </div>
  );
}
