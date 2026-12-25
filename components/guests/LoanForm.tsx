export function LoanForm({ formId, title, linkLabel }: { formId: string; title: string; linkLabel: string }) {
  const formUrl = `https://form.jotform.com/${formId}`;

  return (
    <>
      <iframe
        title={title}
        src={`${formUrl}?isIframeEmbed=1`}
        allow="camera"
        loading="lazy"
        className="block h-[75vh] min-h-[34rem] w-full rounded-2xl border border-[#dce6d9] bg-white"
      />
      <a href={formUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-semibold text-[#214636] underline underline-offset-4">
        {linkLabel}
      </a>
    </>
  );
}
