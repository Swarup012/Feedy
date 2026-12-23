export function buildWidgetEmbed(origin: string, apiKey: string, color: string) {
  return `<!-- Feedy Widget -->
<script src="${origin}/widget.js"></script>
<script>
  FeedyWidget.init({
    apiKey: ${JSON.stringify(apiKey)},
    baseUrl: ${JSON.stringify(origin)},
    color: ${JSON.stringify(color)}
  });
</script>`;
}
