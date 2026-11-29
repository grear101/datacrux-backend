import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';

/** Use alongside JwtAuthGuard + RolesGuard: @Roles('owner', 'admin') blocks 'staff' (and anyone else not listed). */
export const Roles = (...roles: string[]) => SetMetadata(ROLES_KEY, roles);
