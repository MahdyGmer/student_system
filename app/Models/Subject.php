<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Subject extends Model
{
    protected $fillable = ['name', 'code', 'classroom_id', 'max_score', 'pass_score'];

    protected function casts(): array
    {
        return [
            'max_score' => 'integer',
            'pass_score' => 'integer',
        ];
    }

    public function classroom()
    {
        return $this->belongsTo(Classroom::class);
    }

    public function grades()
    {
        return $this->hasMany(Grade::class);
    }
}
