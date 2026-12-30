/** A row's place among the rows of its group, which is as far as it can move. */
export interface RowPlace<Row extends { readonly group: string }> {
  readonly row: Row;
  readonly index: number;
  readonly count: number;
}
