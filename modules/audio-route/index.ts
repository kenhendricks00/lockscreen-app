import { requireOptionalNativeModule } from 'expo';

type AudioRouteModule = {
  isHeadphonesConnected(): boolean;
  speak(lines: string[], requireHeadphones: boolean, rate: number, preview: boolean): Promise<void>;
};

// Only exists in a real build; Expo Go and the web preview don't include it.
export const audioRoute = requireOptionalNativeModule<AudioRouteModule>('AudioRoute');
