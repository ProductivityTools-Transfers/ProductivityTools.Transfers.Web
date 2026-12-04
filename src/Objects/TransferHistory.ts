export default interface TransferHistory {
  transferHistoryId: number | null;
  date: Date | string | null;
  source: string | null;
  target: string | null;
  value: number | string | null;
  valueComment: string | null;
  targetTag?: string | null;
  sourceType?: string | null;
  targetType?: string | null;

  artificalKey?: string | null;
}
