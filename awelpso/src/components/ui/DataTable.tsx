'use client';

import React, { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  ColumnDef,
  flexRender,
  SortingState,
  ColumnFiltersState,
} from '@tanstack/react-table';
import Icon from '@/components/ui/AppIcon';

interface DataTableProps<TData> {
  columns: ColumnDef<TData, any>[];
  data: TData[];
  searchPlaceholder?: string;
  searchColumn?: string;
  enableExport?: boolean;
  exportFilename?: string;
  filterComponent?: React.ReactNode;
}

export function DataTable<TData>({
  columns,
  data,
  searchPlaceholder = 'Cari data...',
  searchColumn,
  enableExport = true,
  exportFilename = 'data-export.csv',
  filterComponent,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = useState('');
  const [columnFilters, setColumnFilters] = useState<ColumnFiltersState>([]);

  const table = useReactTable({
    data,
    columns,
    state: {
      sorting,
      globalFilter,
      columnFilters,
    },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnFiltersChange: setColumnFilters,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: {
      pagination: {
        pageSize: 15,
      },
    },
  });

  const exportToCSV = () => {
    if (!data || data.length === 0) return;
    
    // Ambil header dari columns
    const headers = columns
      .filter((col: any) => col.accessorKey || col.header)
      .map((col: any) => (typeof col.header === 'string' ? col.header : col.accessorKey || ''));

    // Ambil nilai row
    const rows = table.getFilteredRowModel().rows.map(row => {
      return columns
        .filter((col: any) => col.accessorKey || col.header)
        .map((col: any) => {
          const val = col.accessorKey ? (row.original as any)[col.accessorKey] : '';
          return `"${String(val ?? '').replace(/"/g, '""')}"`;
        })
        .join(';');
    });

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', exportFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative flex-1 max-w-sm">
          <Icon
            name="MagnifyingGlassIcon"
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none"
          />
          <input
            type="text"
            value={globalFilter ?? ''}
            onChange={e => setGlobalFilter(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-border bg-input text-foreground text-sm placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring transition-all"
          />
        </div>

        {/* Action Controls & Filters */}
        <div className="flex items-center gap-2 flex-wrap ml-auto">
          {filterComponent}

          {enableExport && (
            <button
              onClick={exportToCSV}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-border bg-card hover:bg-muted text-xs font-600 text-foreground transition-all duration-150"
              title="Export filtered data ke CSV"
            >
              <Icon name="ArrowDownTrayIcon" size={14} className="text-muted-foreground" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Table Container */}
      <div className="bg-card rounded-xl border border-border shadow-card overflow-hidden">
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              {table.getHeaderGroups().map(headerGroup => (
                <tr key={headerGroup.id} className="border-b border-border bg-muted/40">
                  {headerGroup.headers.map(header => {
                    const canSort = header.column.getCanSort();
                    const isSorted = header.column.getIsSorted();

                    return (
                      <th
                        key={header.id}
                        className={`py-3 px-4 text-left text-xs font-600 uppercase tracking-wider text-muted-foreground select-none ${
                          canSort ? 'cursor-pointer hover:bg-muted/60 transition-colors' : ''
                        }`}
                        onClick={header.column.getToggleSortingHandler()}
                      >
                        <div className="flex items-center gap-1.5">
                          {flexRender(header.column.columnDef.header, header.getContext())}
                          {canSort && (
                            <span className="text-muted-foreground/60 inline-flex flex-col">
                              {isSorted === 'asc' ? (
                                <Icon name="ChevronUpIcon" size={14} className="text-primary font-bold" />
                              ) : isSorted === 'desc' ? (
                                <Icon name="ChevronDownIcon" size={14} className="text-primary font-bold" />
                              ) : (
                                <Icon name="ChevronUpDownIcon" size={14} className="opacity-40" />
                              )}
                            </span>
                          )}
                        </div>
                      </th>
                    );
                  })}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="py-12 text-center text-muted-foreground">
                    <Icon name="CircleStackIcon" size={32} className="mx-auto mb-2 text-muted-foreground/50" />
                    <p className="text-sm font-500">Tidak ada data yang cocok dengan kriteria pencarian</p>
                  </td>
                </tr>
              ) : (
                table.getRowModel().rows.map((row, idx) => (
                  <tr
                    key={row.id}
                    className={`border-b border-border transition-colors ${
                      idx % 2 === 0 ? 'bg-card' : 'bg-muted/15'
                    } hover:bg-primary/5`}
                  >
                    {row.getVisibleCells().map(cell => (
                      <td key={cell.id} className="py-2.5 px-4 text-xs text-foreground">
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination & Status Footer */}
        <div className="flex flex-col sm:flex-row items-center justify-between px-4 py-3 border-t border-border gap-3 text-xs text-muted-foreground">
          <div className="flex items-center gap-3">
            <span>
              Menampilkan{' '}
              <strong className="text-foreground">
                {table.getState().pagination.pageIndex * table.getState().pagination.pageSize + 1}
              </strong>{' '}
              sampai{' '}
              <strong className="text-foreground">
                {Math.min(
                  (table.getState().pagination.pageIndex + 1) * table.getState().pagination.pageSize,
                  table.getFilteredRowModel().rows.length
                )}
              </strong>{' '}
              dari <strong className="text-foreground">{table.getFilteredRowModel().rows.length}</strong> data
            </span>

            <select
              value={table.getState().pagination.pageSize}
              onChange={e => {
                table.setPageSize(Number(e.target.value));
              }}
              className="px-2 py-1 rounded border border-border bg-input text-foreground text-xs focus:outline-none"
            >
              {[10, 15, 25, 50, 100].map(pageSize => (
                <option key={pageSize} value={pageSize}>
                  Tampilkan {pageSize}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => table.setPageIndex(0)}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Halaman pertama"
            >
              <Icon name="ChevronDoubleLeftIcon" size={14} />
            </button>
            <button
              onClick={() => table.previousPage()}
              disabled={!table.getCanPreviousPage()}
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Halaman sebelumnya"
            >
              <Icon name="ChevronLeftIcon" size={14} />
            </button>

            <span className="px-3 font-600 text-foreground">
              {table.getState().pagination.pageIndex + 1} / {table.getPageCount() || 1}
            </span>

            <button
              onClick={() => table.nextPage()}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Halaman selanjutnya"
            >
              <Icon name="ChevronRightIcon" size={14} />
            </button>
            <button
              onClick={() => table.setPageIndex(table.getPageCount() - 1)}
              disabled={!table.getCanNextPage()}
              className="p-1.5 rounded-lg border border-border hover:bg-muted transition-colors disabled:opacity-30 disabled:cursor-not-allowed"
              title="Halaman terakhir"
            >
              <Icon name="ChevronDoubleRightIcon" size={14} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
