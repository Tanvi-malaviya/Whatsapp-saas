import React from 'react';
import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/ui/button';

interface DataTablePaginationProps {
    currentPage: number;
    pageSize: number;
    totalItems: number;
    onPageChange: (page: number) => void;
    onPageSizeChange?: (pageSize: number) => void;
    pageSizeOptions?: number[];
    itemLabel?: string;
    className?: string;
}

export function DataTablePagination({
    currentPage,
    pageSize,
    totalItems,
    onPageChange,
    onPageSizeChange,
    pageSizeOptions = [10, 25, 50, 100],
    itemLabel = 'records',
    className = '',
}: DataTablePaginationProps) {
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const validCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
    const fromIndex = totalItems === 0 ? 0 : (validCurrentPage - 1) * pageSize + 1;
    const toIndex = Math.min(validCurrentPage * pageSize, totalItems);

    // Generate page numbers with ellipsis
    const getPageNumbers = () => {
        const pages: (number | string)[] = [];
        if (totalPages <= 7) {
            for (let i = 1; i <= totalPages; i++) pages.push(i);
        } else {
            pages.push(1);
            if (validCurrentPage > 3) pages.push('...');
            const start = Math.max(2, validCurrentPage - 1);
            const end = Math.min(totalPages - 1, validCurrentPage + 1);
            for (let i = start; i <= end; i++) {
                if (!pages.includes(i)) pages.push(i);
            }
            if (validCurrentPage < totalPages - 2) pages.push('...');
            pages.push(totalPages);
        }
        return pages;
    };

    if (totalItems === 0) {
        return null;
    }

    return (
        <div
            className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 border-t border-border/70 text-xs text-muted-foreground select-none ${className}`}
        >
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
                <span>
                    Showing <strong className="text-foreground font-semibold">{fromIndex}</strong> to{' '}
                    <strong className="text-foreground font-semibold">{toIndex}</strong> of{' '}
                    <strong className="text-foreground font-semibold">{totalItems.toLocaleString()}</strong> {itemLabel}
                </span>

                {onPageSizeChange && (
                    <div className="flex items-center gap-1.5 ml-0 sm:ml-2">
                        <span className="text-[11px] text-muted-foreground hidden md:inline">Per page:</span>
                        <select
                            value={pageSize}
                            onChange={(e) => {
                                onPageSizeChange(Number(e.target.value));
                                onPageChange(1);
                            }}
                            className="h-7 rounded border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            {pageSizeOptions.map((opt) => (
                                <option key={opt} value={opt}>
                                    {opt}
                                </option>
                            ))}
                        </select>
                    </div>
                )}
            </div>

            <div className="flex items-center gap-1">
                <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    className="size-7"
                    disabled={validCurrentPage <= 1}
                    onClick={() => onPageChange(1)}
                    title="First page"
                >
                    <ChevronsLeft className="size-3.5" />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    className="size-7"
                    disabled={validCurrentPage <= 1}
                    onClick={() => onPageChange(validCurrentPage - 1)}
                    title="Previous page"
                >
                    <ChevronLeft className="size-3.5" />
                </Button>

                <div className="flex items-center gap-1 mx-1">
                    {getPageNumbers().map((p, idx) =>
                        typeof p === 'number' ? (
                            <Button
                                key={idx}
                                variant={p === validCurrentPage ? 'default' : 'outline'}
                                size="icon"
                                type="button"
                                className={`size-7 text-xs font-semibold ${
                                    p === validCurrentPage
                                        ? 'bg-primary text-primary-foreground pointer-events-none'
                                        : 'hover:bg-muted'
                                }`}
                                onClick={() => onPageChange(p)}
                            >
                                {p}
                            </Button>
                        ) : (
                            <span key={idx} className="px-1 text-muted-foreground/60 text-xs">
                                …
                            </span>
                        )
                    )}
                </div>

                <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    className="size-7"
                    disabled={validCurrentPage >= totalPages}
                    onClick={() => onPageChange(validCurrentPage + 1)}
                    title="Next page"
                >
                    <ChevronRight className="size-3.5" />
                </Button>
                <Button
                    variant="outline"
                    size="icon"
                    type="button"
                    className="size-7"
                    disabled={validCurrentPage >= totalPages}
                    onClick={() => onPageChange(totalPages)}
                    title="Last page"
                >
                    <ChevronsRight className="size-3.5" />
                </Button>
            </div>
        </div>
    );
}
