<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! in_array(DB::getDriverName(), ['sqlite', 'mysql', 'mariadb'], true)) {
            throw new RuntimeException('Append-only audit triggers require SQLite, MySQL or MariaDB.');
        }
        Schema::create('support_sessions', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->unsignedBigInteger('tenant_id')->index();
            $t->unsignedBigInteger('actor_id');
            $t->string('subject_type', 12);
            $t->unsignedBigInteger('subject_id');
            $t->string('reason', 300);
            $t->unsignedBigInteger('approved_by')->nullable();
            $t->timestamp('started_at')->nullable();
            $t->timestamp('expires_at');
            $t->timestamp('revoked_at')->nullable();
            $t->timestamp('created_at');
        });
        Schema::create('privileged_audit_events', function (Blueprint $t) {
            $t->id();
            $t->uuid('support_session_id')->nullable()->index();
            $t->unsignedBigInteger('tenant_id')->nullable()->index();
            $t->unsignedBigInteger('actor_id');
            $t->string('subject_type', 12)->nullable();
            $t->unsignedBigInteger('subject_id')->nullable();
            $t->string('action', 120);
            $t->timestamp('created_at');
        });
        foreach (['UPDATE', 'DELETE'] as $verb) {
            $trigger = 'protect_audit_'.strtolower($verb);
            if (DB::getDriverName() === 'sqlite') {
                DB::unprepared("CREATE TRIGGER $trigger BEFORE $verb ON privileged_audit_events BEGIN SELECT RAISE(ABORT, 'Append-only audit log'); END");
            } elseif (in_array(DB::getDriverName(), ['mysql', 'mariadb'], true)) {
                DB::unprepared("CREATE TRIGGER $trigger BEFORE $verb ON privileged_audit_events FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'Append-only audit log'");
            }
        }
    }

    public function down(): void
    {
        if (DB::table('privileged_audit_events')->exists() || DB::table('support_sessions')->exists()) {
            throw new RuntimeException('Retain support and audit history. Use a forward migration.');
        }
        Schema::dropIfExists('privileged_audit_events');
        Schema::dropIfExists('support_sessions');
    }
};
