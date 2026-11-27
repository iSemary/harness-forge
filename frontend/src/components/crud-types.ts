import type { ColumnDef } from "@tanstack/react-table";
import type { ElementType, ReactNode } from "react";
import type { TableFilterDef } from "@/components/ui/table-filter-fields";
import type { PaginatedResponse, TableParams } from "@/lib/resources";
import type { SheetWidthPreset } from "@/components/ui/sheet";

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldDef {
  name: string;
  label: string;
  type?: "text" | "textarea" | "select" | "number" | "switch" | "url";
  placeholder?: string;
  required?: boolean;
  options?: FieldOption[];
  defaultValue?: string | number | boolean;
  helperText?: string;
  disabledOnEdit?: boolean;
}

export interface SimpleCRUDConfig<T extends { uuid: string }> {
  title: string;
  subtitle?: string;
  icon?: ElementType<{ className?: string }>;
  createLabel: string;
  entityNameField?: keyof T & string;
  auditableType?: string;
  persistenceKey: string;
  serverSide?: boolean;
  searchableColumns?: string[];
  fields: FieldDef[];
  filters?: TableFilterDef[];
  columns: Array<ColumnDef<T>>;
  listFn: (params?: TableParams) => Promise<PaginatedResponse<T>>;
  createFn?: (payload: Record<string, unknown>) => Promise<T>;
  updateFn?: (id: string, payload: Record<string, unknown>) => Promise<T>;
  deleteFn?: (id: string) => Promise<void>;
  restoreFn?: (id: string) => Promise<void>;
  forceDeleteFn?: (id: string) => Promise<void>;
  bulkDeleteFn?: (ids: string[]) => Promise<void>;
  exportCsvFn?: (params?: TableParams) => Promise<Blob>;
  importCsvFn?: (file: File) => Promise<{ imported: number; errors: string[] }>;
  exportFileName?: string;
  createPermission?: string;
  editPermission?: string;
  deletePermission?: string;
  restorePermission?: string;
  forceDeletePermission?: string;
  importPermission?: string;
  exportPermission?: string;
  enableCreate?: boolean;
  sheetWidth?: SheetWidthPreset;
  validate?: (values: Record<string, unknown>, isEditing: boolean) => Record<string, string>;
  rowActions?: (row: T) => ReactNode;
  onRowClick?: (row: T) => void;
}
