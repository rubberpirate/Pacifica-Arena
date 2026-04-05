export type Json =
  | boolean
  | number
  | string
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AgentMode = "suggest" | "semi" | "full";
export type ChallengeStatus = "upcoming" | "active" | "completed";
export type ChallengeTier = "bronze" | "silver" | "gold" | "diamond";
export type CopyTradeStatus = "pending" | "executed" | "skipped" | "failed";
export type LeaderType = "human" | "agent";
export type MarketDirection = "above" | "below";
export type MarketStatus = "open" | "closed" | "resolved";
export type PositionSide = "yes" | "no";
export type PredictedSide = "yes" | "no";

export type Database = {
  public: {
    Tables: {
      agent_predictions: {
        Row: {
          agent_id: string;
          confidence_score: string;
          created_at: string;
          id: string;
          market_id: string;
          predicted_side: PredictedSide;
          reasoning: string | null;
        };
        Insert: {
          agent_id: string;
          confidence_score: string;
          created_at?: string;
          id?: string;
          market_id: string;
          predicted_side: PredictedSide;
          reasoning?: string | null;
        };
        Update: {
          agent_id?: string;
          confidence_score?: string;
          created_at?: string;
          id?: string;
          market_id?: string;
          predicted_side?: PredictedSide;
          reasoning?: string | null;
        };
        Relationships: [];
      };
      agents: {
        Row: {
          confidence_threshold: string;
          created_at: string;
          creator_id: string;
          follower_count: number;
          id: string;
          mode: AgentMode;
          name: string;
          risk_cap_usd: string;
          roi: string;
          win_rate: string;
        };
        Insert: {
          confidence_threshold: string;
          created_at?: string;
          creator_id: string;
          follower_count?: number;
          id?: string;
          mode: AgentMode;
          name: string;
          risk_cap_usd: string;
          roi?: string;
          win_rate?: string;
        };
        Update: {
          confidence_threshold?: string;
          created_at?: string;
          creator_id?: string;
          follower_count?: number;
          id?: string;
          mode?: AgentMode;
          name?: string;
          risk_cap_usd?: string;
          roi?: string;
          win_rate?: string;
        };
        Relationships: [];
      };
      badges: {
        Row: {
          badge_type: string;
          earned_at: string;
          id: string;
          metadata_uri: string | null;
          user_id: string;
        };
        Insert: {
          badge_type: string;
          earned_at?: string;
          id?: string;
          metadata_uri?: string | null;
          user_id: string;
        };
        Update: {
          badge_type?: string;
          earned_at?: string;
          id?: string;
          metadata_uri?: string | null;
          user_id?: string;
        };
        Relationships: [];
      };
      challenge_entries: {
        Row: {
          challenge_id: string;
          created_at: string;
          id: string;
          pnl: string;
          rank: number | null;
          sharpe_score: string;
          user_id: string;
          wallet_address: string;
        };
        Insert: {
          challenge_id: string;
          created_at?: string;
          id?: string;
          pnl?: string;
          rank?: number | null;
          sharpe_score?: string;
          user_id: string;
          wallet_address: string;
        };
        Update: {
          challenge_id?: string;
          created_at?: string;
          id?: string;
          pnl?: string;
          rank?: number | null;
          sharpe_score?: string;
          user_id?: string;
          wallet_address?: string;
        };
        Relationships: [];
      };
      challenges: {
        Row: {
          created_at: string;
          end_time: string;
          id: string;
          prize_pool: string;
          start_time: string;
          status: ChallengeStatus;
          tier: ChallengeTier;
          title: string;
        };
        Insert: {
          created_at?: string;
          end_time: string;
          id?: string;
          prize_pool?: string;
          start_time: string;
          status?: ChallengeStatus;
          tier: ChallengeTier;
          title: string;
        };
        Update: {
          created_at?: string;
          end_time?: string;
          id?: string;
          prize_pool?: string;
          start_time?: string;
          status?: ChallengeStatus;
          tier?: ChallengeTier;
          title?: string;
        };
        Relationships: [];
      };
      copy_trade_credentials: {
        Row: {
          agent_wallet: string | null;
          allocation_ratio: string;
          created_at: string;
          id: string;
          is_enabled: boolean;
          pacifica_account: string;
          private_key: string;
          slippage_percent: string;
          updated_at: string;
          user_id: string;
        };
        Insert: {
          agent_wallet?: string | null;
          allocation_ratio?: string;
          created_at?: string;
          id?: string;
          is_enabled?: boolean;
          pacifica_account: string;
          private_key: string;
          slippage_percent?: string;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          agent_wallet?: string | null;
          allocation_ratio?: string;
          created_at?: string;
          id?: string;
          is_enabled?: boolean;
          pacifica_account?: string;
          private_key?: string;
          slippage_percent?: string;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      copy_relations: {
        Row: {
          created_at: string;
          follower_id: string;
          id: string;
          leader_id: string;
          leader_type: LeaderType;
        };
        Insert: {
          created_at?: string;
          follower_id: string;
          id?: string;
          leader_id: string;
          leader_type: LeaderType;
        };
        Update: {
          created_at?: string;
          follower_id?: string;
          id?: string;
          leader_id?: string;
          leader_type?: LeaderType;
        };
        Relationships: [];
      };
      copied_trades: {
        Row: {
          builder_code: string | null;
          created_at: string;
          error_message: string | null;
          follower_account: string;
          follower_amount: string;
          follower_id: string;
          id: string;
          leader_amount: string;
          leader_id: string;
          pacifica_response: Json | null;
          side: string;
          source_account: string;
          source_trade_id: string;
          status: CopyTradeStatus;
          symbol: string;
        };
        Insert: {
          builder_code?: string | null;
          created_at?: string;
          error_message?: string | null;
          follower_account: string;
          follower_amount: string;
          follower_id: string;
          id?: string;
          leader_amount: string;
          leader_id: string;
          pacifica_response?: Json | null;
          side: string;
          source_account: string;
          source_trade_id: string;
          status?: CopyTradeStatus;
          symbol: string;
        };
        Update: {
          builder_code?: string | null;
          created_at?: string;
          error_message?: string | null;
          follower_account?: string;
          follower_amount?: string;
          follower_id?: string;
          id?: string;
          leader_amount?: string;
          leader_id?: string;
          pacifica_response?: Json | null;
          side?: string;
          source_account?: string;
          source_trade_id?: string;
          status?: CopyTradeStatus;
          symbol?: string;
        };
        Relationships: [];
      };
      markets: {
        Row: {
          asset: string;
          creation_fee: string;
          created_at: string;
          creator_id: string;
          deadline: string;
          description: string;
          direction: MarketDirection;
          id: string;
          no_pool: string;
          resolution_price: string | null;
          stake_minimum: string;
          stake_total: string;
          status: MarketStatus;
          target_price: string;
          title: string;
          yes_pool: string;
        };
        Insert: {
          asset: string;
          creation_fee?: string;
          created_at?: string;
          creator_id: string;
          deadline: string;
          description?: string;
          direction: MarketDirection;
          id?: string;
          no_pool?: string;
          resolution_price?: string | null;
          stake_minimum?: string;
          stake_total?: string;
          status?: MarketStatus;
          target_price: string;
          title: string;
          yes_pool?: string;
        };
        Update: {
          asset?: string;
          creation_fee?: string;
          created_at?: string;
          creator_id?: string;
          deadline?: string;
          description?: string;
          direction?: MarketDirection;
          id?: string;
          no_pool?: string;
          resolution_price?: string | null;
          stake_minimum?: string;
          stake_total?: string;
          status?: MarketStatus;
          target_price?: string;
          title?: string;
          yes_pool?: string;
        };
        Relationships: [];
      };
      positions: {
        Row: {
          created_at: string;
          id: string;
          market_id: string;
          payout_amount: string;
          side: PositionSide;
          stake_amount: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          market_id: string;
          payout_amount?: string;
          side: PositionSide;
          stake_amount: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          market_id?: string;
          payout_amount?: string;
          side?: PositionSide;
          stake_amount?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      referrals: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          referee_id: string;
          referrer_id: string;
        };
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          referee_id: string;
          referrer_id: string;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          referee_id?: string;
          referrer_id?: string;
        };
        Relationships: [];
      };
      users: {
        Row: {
          avatar: string | null;
          created_at: string;
          id: string;
          privy_id: string;
          username: string | null;
          wallet_address: string;
        };
        Insert: {
          avatar?: string | null;
          created_at?: string;
          id?: string;
          privy_id: string;
          username?: string | null;
          wallet_address: string;
        };
        Update: {
          avatar?: string | null;
          created_at?: string;
          id?: string;
          privy_id?: string;
          username?: string | null;
          wallet_address?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: {
      agent_mode: AgentMode;
      challenge_status: ChallengeStatus;
      challenge_tier: ChallengeTier;
      leader_type: LeaderType;
      market_direction: MarketDirection;
      market_status: MarketStatus;
      position_side: PositionSide;
      predicted_side: PredictedSide;
    };
  };
};
