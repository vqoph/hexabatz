import { useState } from 'react';
import clsx from 'clsx';
import { Button } from '@/components/ui/Button';
import { useRegenerateAllThumbnailsMutation } from '@/store/store';
import { useToast } from '@/providers/ToastProvider';

export function ThumbnailDebugPanel() {
  const { showToast } = useToast();
  const [regenerateAll, { isLoading }] = useRegenerateAllThumbnailsMutation();
  const [result, setResult] = useState<string | null>(null);

  const handleRegenerate = async () => {
    const confirmed = window.confirm(
      'Regenerate list thumbnails for every document? This may take a while.',
    );
    if (!confirmed) return;

    setResult(null);
    try {
      const data = await regenerateAll().unwrap();
      const summary = `Processed ${data.processed}, failed ${data.failed}.`;
      setResult(
        data.errors?.length
          ? `${summary} First errors: ${data.errors.slice(0, 3).join('; ')}`
          : summary,
      );
      showToast('saved', summary);
    } catch {
      showToast('error', 'Failed to regenerate thumbnails.');
    }
  };

  return (
    <section className={clsx(['mt-4 flex flex-col gap-3 py-4'])} aria-label="Debug tools">
      <div className="flex flex-col gap-1">
        <p className="text-[13px] font-bold text-[#ea580c]">DEBUG (SUPER ADMIN)</p>
        <p className="text-[13px] text-text-secondary">
          Force-regenerate list preview thumbnails for all documents.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="secondary"
          disabled={isLoading}
          onClick={() => void handleRegenerate()}
          className="shadow-none"
        >
          {isLoading ? 'Regenerating…' : 'Regenerate all thumbnails'}
        </Button>
        {result ? <p className="text-sm text-text-secondary">{result}</p> : null}
      </div>
    </section>
  );
}
