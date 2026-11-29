type ProviderReadiness = { id: string; ready: boolean };

export function canSendAgentMessage(input: {
  enabled: boolean;
  loading: boolean;
  running: boolean;
  providerId: string;
  providers: ProviderReadiness[];
  text: string;
}) {
  return input.enabled && !input.loading && !input.running && !!input.text.trim() &&
    input.providers.some((provider) => provider.id === input.providerId && provider.ready);
}
