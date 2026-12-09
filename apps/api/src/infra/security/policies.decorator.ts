import { SetMetadata } from '@nestjs/common';
import { Action, Subjects } from '@/app/common/security/ability.factory';

export interface Policy {
  action: Action;
  subject: Subjects;
}

export const CHECK_POLICIES_KEY = 'check_policy';
export const CheckPolicies = (...requirements: Policy[]) =>
  SetMetadata(CHECK_POLICIES_KEY, requirements);
