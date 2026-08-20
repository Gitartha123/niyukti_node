import { SelectQueryBuilder, ObjectLiteral } from "typeorm";

export interface PaginationOptions {
    page: number;
    limit: number;
    search?: string;
    sortBy?: string;
    sortOrder?: 'asc' | 'desc';
    filters?: Record<string, string>;
    officeId?: string | number;
}

export interface PaginatedResult<T> {
    data: T[];
    meta: {
        totalItems: number;
        itemCount: number;
        itemsPerPage: number;
        totalPages: number;
        currentPage: number;
    };
}

/**
 * A reusable utility to paginate any TypeORM QueryBuilder.
 * 
 * @param queryBuilder The TypeORM SelectQueryBuilder to paginate
 * @param options Pagination options containing page and limit
 * @returns A structured paginated result
 */
export async function paginate<T extends ObjectLiteral>(
    queryBuilder: SelectQueryBuilder<T>,
    options: PaginationOptions
): Promise<PaginatedResult<T>> {
    // Default to page 1 and limit 10 if not provided
    const page = options.page > 0 ? options.page : 1;
    const limit = options.limit > 0 ? options.limit : 10;
    
    // TypeORM uses skip and take for pagination
    const skip = (page - 1) * limit;

    // getManyAndCount executes two queries: one to get the data, one to count total matching rows
    const [data, totalItems] = await queryBuilder
        .skip(skip)
        .take(limit)
        .getManyAndCount();

    return {
        data,
        meta: {
            totalItems,
            itemCount: data.length,
            itemsPerPage: limit,
            totalPages: Math.ceil(totalItems / limit),
            currentPage: page,
        }
    };
}
