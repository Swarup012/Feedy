export function buildWidgetEmbed(origin: string, apiKey: string, color: string) {
  return `<!-- Faddy Widget -->
<script src="${origin}/widget.js"></script>
<script>
  FaddyWidget.init({
    apiKey: ${JSON.stringify(apiKey)},
    baseUrl: ${JSON.stringify(origin)},
    color: ${JSON.stringify(color)}
  });
</script>`;
}
