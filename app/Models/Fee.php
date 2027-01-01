<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Fee extends Model
{
    protected $fillable = ['classroom_id', 'title', 'amount', 'academic_year'];

    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
        ];
    }

    public function classroom()
    {
        return $this->belongsTo(Classroom::class);
    }
}
