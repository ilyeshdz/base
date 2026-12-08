export interface Button<Context = void> {
  id: string;
  label: string;
  emoji?: string;
  action(context: Context): Promise<void> | void;
}
