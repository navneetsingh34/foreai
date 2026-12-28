import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy } from 'passport-jwt';
import { Request } from 'express';
import { requireJwtSecret } from '../../common/env';
import { RequestUser } from '../../common/types/request-user.interface';
import { AuthService, JwtPayload } from '../auth.service';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private readonly authService: AuthService) {
    super({
      jwtFromRequest: (req: Request) => req?.cookies?.['accessToken'] ?? null,
      ignoreExpiration: false,
      algorithms: ['HS256'],
      secretOrKey: requireJwtSecret('JWT_ACCESS_SECRET'),
    });
  }

  async validate(payload: JwtPayload): Promise<RequestUser> {
    const user = await this.authService.findUser(payload);
    if (!user) throw new UnauthorizedException('User no longer exists');
    return user;
  }
}
