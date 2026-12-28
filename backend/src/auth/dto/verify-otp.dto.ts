import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

export class OtpChallengeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1024)
  challenge: string;
}

export class VerifyOtpDto extends OtpChallengeDto {
  @Matches(/^\d{6}$/, { message: 'Enter the 6-digit code' })
  code: string;
}
