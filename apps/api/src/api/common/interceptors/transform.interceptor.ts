import { Injectable, NestInterceptor, ExecutionContext, CallHandler } from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';
import { plainToInstance } from 'class-transformer';
import { SetMetadata } from '@nestjs/common';

export const TransformTo = <T>(dto: new () => T) => SetMetadata('transformTo', dto);

@Injectable()
export class TransformInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const handler = context.getHandler();
    const transformTo = Reflect.getMetadata('transformTo', handler);

    return next.handle().pipe(
      map((data) => {
        if (!transformTo) {
          return data;
        }

        if (Array.isArray(data)) {
          return data.map((item) =>
            plainToInstance(transformTo, item, {
              excludeExtraneousValues: true,
            }),
          );
        }

        return plainToInstance(transformTo, data, {
          excludeExtraneousValues: true,
        });
      }),
    );
  }
}
