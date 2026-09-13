import React, { useState, useCallback } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, StyleSheet, Platform } from 'react-native';
import { useQuery, useMutation } from '@apollo/client';
import { GET_TODOS, CREATE_TODO, UPDATE_TODO, TOGGLE_TODO, DELETE_TODO } from './operations';

type Priority = 'low' | 'medium' | 'high';
type SortField = 'createdAt' | 'title' | 'priority' | 'completed';
type SortDir = 'ASC' | 'DESC';

interface Todo {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  priority: Priority;
  createdAt: string;
  updatedAt: string;
}

const PRIORITY_COLORS: Record<Priority, string> = { high: '#EF4444', medium: '#F59E0B', low: '#10B981' };

export default function TodoAdmin() {
  const [sortField, setSortField] = useState<SortField>('createdAt');
  const [sortDir, setSortDir] = useState<SortDir>('DESC');
  const [filterCompleted, setFilterCompleted] = useState<boolean | undefined>(undefined);
  const [filterPriority, setFilterPriority] = useState<Priority | ''>('');
  const [searchText, setSearchText] = useState('');

  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newPriority, setNewPriority] = useState<Priority>('medium');

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPriority, setEditPriority] = useState<Priority>('medium');

  const filter: Record<string, unknown> = {};
  if (filterCompleted !== undefined) filter.completed = filterCompleted;
  if (filterPriority) filter.priority = filterPriority;
  if (searchText.trim()) filter.search = searchText.trim();

  const { data, loading, refetch } = useQuery(GET_TODOS, {
    variables: {
      filter: Object.keys(filter).length ? filter : undefined,
      sort: { field: sortField, direction: sortDir },
    },
    fetchPolicy: 'cache-and-network',
  });

  const [createTodo] = useMutation(CREATE_TODO, { onCompleted: () => { setNewTitle(''); setNewDesc(''); setNewPriority('medium'); refetch(); } });
  const [updateTodo] = useMutation(UPDATE_TODO, { onCompleted: () => { setEditingId(null); refetch(); } });
  const [toggleTodo] = useMutation(TOGGLE_TODO, { onCompleted: () => refetch() });
  const [deleteTodo] = useMutation(DELETE_TODO, { onCompleted: () => refetch() });

  const handleSort = useCallback((field: SortField) => {
    if (field === sortField) {
      setSortDir(d => d === 'ASC' ? 'DESC' : 'ASC');
    } else {
      setSortField(field);
      setSortDir('ASC');
    }
  }, [sortField]);

  const startEdit = (todo: Todo) => {
    setEditingId(todo.id);
    setEditTitle(todo.title);
    setEditDesc(todo.description || '');
    setEditPriority(todo.priority);
  };

  const saveEdit = () => {
    if (!editingId) return;
    updateTodo({ variables: { id: editingId, input: { title: editTitle, description: editDesc || null, priority: editPriority } } });
  };

  const todos: Todo[] = data?.todos || [];
  const sortArrow = (field: SortField) => sortField === field ? (sortDir === 'ASC' ? ' ↑' : ' ↓') : '';

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Todo Admin</Text>
        <Text style={styles.headerSubtitle}>{todos.length} items</Text>
      </View>

      {/* Filters */}
      <View style={styles.filterBar}>
        <TextInput style={styles.searchInput} placeholder="Search todos..." value={searchText} onChangeText={setSearchText} placeholderTextColor="#9CA3AF" />
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Status:</Text>
          {[
            { label: 'All', value: undefined },
            { label: 'Active', value: false },
            { label: 'Done', value: true },
          ].map((opt) => (
            <TouchableOpacity
              key={String(opt.value)}
              style={[styles.filterChip, filterCompleted === opt.value && styles.filterChipActive]}
              onPress={() => setFilterCompleted(opt.value)}
            >
              <Text style={[styles.filterChipText, filterCompleted === opt.value && styles.filterChipTextActive]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <View style={styles.filterGroup}>
          <Text style={styles.filterLabel}>Priority:</Text>
          {[
            { label: 'All', value: '' },
            { label: 'High', value: 'high' },
            { label: 'Medium', value: 'medium' },
            { label: 'Low', value: 'low' },
          ].map((opt) => (
            <TouchableOpacity
              key={opt.value}
              style={[styles.filterChip, filterPriority === opt.value && styles.filterChipActive]}
              onPress={() => setFilterPriority(opt.value as Priority | '')}
            >
              <Text style={[styles.filterChipText, filterPriority === opt.value && styles.filterChipTextActive]}>{opt.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Add new */}
      <View style={styles.addRow}>
        <TextInput style={[styles.addInput, { flex: 2 }]} placeholder="Title" value={newTitle} onChangeText={setNewTitle} placeholderTextColor="#9CA3AF" />
        <TextInput style={[styles.addInput, { flex: 3 }]} placeholder="Description (optional)" value={newDesc} onChangeText={setNewDesc} placeholderTextColor="#9CA3AF" />
        <View style={styles.priorityPicker}>
          {(['low', 'medium', 'high'] as Priority[]).map((p) => (
            <TouchableOpacity
              key={p}
              style={[styles.priorityOption, newPriority === p && { backgroundColor: PRIORITY_COLORS[p] + '30' }]}
              onPress={() => setNewPriority(p)}
            >
              <Text style={[styles.priorityOptionText, newPriority === p && { color: PRIORITY_COLORS[p], fontWeight: '700' }]}>{p[0].toUpperCase()}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <TouchableOpacity
          style={[styles.addBtn, !newTitle.trim() && styles.addBtnDisabled]}
          onPress={() => newTitle.trim() && createTodo({ variables: { input: { title: newTitle, description: newDesc || undefined, priority: newPriority } } })}
        >
          <Text style={styles.addBtnText}>Add</Text>
        </TouchableOpacity>
      </View>

      {/* Table */}
      <View style={styles.table}>
        <View style={styles.tableHeaderRow}>
          <TouchableOpacity style={styles.colCheck} onPress={() => handleSort('completed')}>
            <Text style={styles.thText}>Done{sortArrow('completed')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.colTitle} onPress={() => handleSort('title')}>
            <Text style={styles.thText}>Title{sortArrow('title')}</Text>
          </TouchableOpacity>
          <View style={styles.colDesc}><Text style={styles.thText}>Description</Text></View>
          <TouchableOpacity style={styles.colPriority} onPress={() => handleSort('priority')}>
            <Text style={styles.thText}>Priority{sortArrow('priority')}</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.colDate} onPress={() => handleSort('createdAt')}>
            <Text style={styles.thText}>Created{sortArrow('createdAt')}</Text>
          </TouchableOpacity>
          <View style={styles.colActions}><Text style={styles.thText}>Actions</Text></View>
        </View>

        {loading && !data && (
          <View style={styles.loadingRow}><Text style={styles.loadingText}>Loading...</Text></View>
        )}

        {todos.map((todo) => (
          <View key={todo.id} style={[styles.tableRow, todo.completed && styles.completedRow]}>
            <View style={styles.colCheck}>
              <TouchableOpacity
                style={[styles.checkbox, todo.completed && styles.checkboxChecked]}
                onPress={() => toggleTodo({ variables: { id: todo.id } })}
              >
                {todo.completed && <Text style={styles.checkmark}>✓</Text>}
              </TouchableOpacity>
            </View>
            <View style={styles.colTitle}>
              {editingId === todo.id ? (
                <TextInput style={styles.editInput} value={editTitle} onChangeText={setEditTitle} autoFocus />
              ) : (
                <Text style={[styles.cellText, todo.completed && styles.completedText]}>{todo.title}</Text>
              )}
            </View>
            <View style={styles.colDesc}>
              {editingId === todo.id ? (
                <TextInput style={styles.editInput} value={editDesc} onChangeText={setEditDesc} />
              ) : (
                <Text style={[styles.cellText, styles.descText]} numberOfLines={2}>{todo.description || '—'}</Text>
              )}
            </View>
            <View style={styles.colPriority}>
              {editingId === todo.id ? (
                <View style={styles.inlinePickerRow}>
                  {(['low', 'medium', 'high'] as Priority[]).map((p) => (
                    <TouchableOpacity key={p} onPress={() => setEditPriority(p)}
                      style={[styles.priorityOption, editPriority === p && { backgroundColor: PRIORITY_COLORS[p] + '30' }]}>
                      <Text style={[styles.priorityOptionText, editPriority === p && { color: PRIORITY_COLORS[p] }]}>{p[0].toUpperCase()}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              ) : (
                <View style={[styles.badge, { backgroundColor: PRIORITY_COLORS[todo.priority] + '18' }]}>
                  <Text style={[styles.badgeText, { color: PRIORITY_COLORS[todo.priority] }]}>{todo.priority}</Text>
                </View>
              )}
            </View>
            <View style={styles.colDate}>
              <Text style={styles.cellText}>{new Date(Number(todo.createdAt)).toLocaleDateString()}</Text>
            </View>
            <View style={styles.colActions}>
              {editingId === todo.id ? (
                <View style={styles.actionRow}>
                  <TouchableOpacity style={styles.saveBtn} onPress={saveEdit}><Text style={styles.saveBtnText}>Save</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditingId(null)}><Text style={styles.cancelBtnText}>Cancel</Text></TouchableOpacity>
                </View>
              ) : (
                <View style={styles.actionRow}>
                  <TouchableOpacity style={styles.editBtn} onPress={() => startEdit(todo)}><Text style={styles.editBtnText}>Edit</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.delBtn} onPress={() => { if (confirm('Delete this todo?')) deleteTodo({ variables: { id: todo.id } }); }}>
                    <Text style={styles.delBtnText}>Delete</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ))}

        {!loading && todos.length === 0 && (
          <View style={styles.emptyRow}><Text style={styles.emptyText}>No todos match your filters</Text></View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F3F4F6', ...(Platform.OS === 'web' ? { minHeight: '100vh' as any } : {}) },
  header: { backgroundColor: '#4F46E5', padding: 24, paddingTop: 32 },
  headerTitle: { fontSize: 24, fontWeight: '700', color: '#FFF' },
  headerSubtitle: { fontSize: 14, color: '#C7D2FE', marginTop: 4 },

  filterBar: { backgroundColor: '#FFF', padding: 16, borderBottomWidth: 1, borderColor: '#E5E7EB', gap: 12 },
  searchInput: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
  filterGroup: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  filterLabel: { fontSize: 13, fontWeight: '600', color: '#6B7280', width: 60 },
  filterChip: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, backgroundColor: '#F3F4F6', borderWidth: 1, borderColor: '#E5E7EB' },
  filterChipActive: { backgroundColor: '#EEF2FF', borderColor: '#6366F1' },
  filterChipText: { fontSize: 13, color: '#6B7280' },
  filterChipTextActive: { color: '#4F46E5', fontWeight: '600' },

  addRow: { flexDirection: 'row', padding: 12, gap: 8, backgroundColor: '#FFF', borderBottomWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  addInput: { backgroundColor: '#F9FAFB', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, fontSize: 14 },
  priorityPicker: { flexDirection: 'row', gap: 4 },
  priorityOption: { width: 28, height: 28, borderRadius: 6, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F3F4F6' },
  priorityOptionText: { fontSize: 12, fontWeight: '500', color: '#9CA3AF' },
  addBtn: { backgroundColor: '#4F46E5', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 8 },
  addBtnDisabled: { opacity: 0.5 },
  addBtnText: { color: '#FFF', fontWeight: '600', fontSize: 14 },

  table: { margin: 16, backgroundColor: '#FFF', borderRadius: 12, overflow: 'hidden', shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
  tableHeaderRow: { flexDirection: 'row', backgroundColor: '#F9FAFB', borderBottomWidth: 2, borderColor: '#E5E7EB', paddingVertical: 12, paddingHorizontal: 8 },
  thText: { fontSize: 12, fontWeight: '700', color: '#374151', textTransform: 'uppercase', letterSpacing: 0.5 },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderColor: '#F3F4F6', paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center' },
  completedRow: { backgroundColor: '#FAFAFA' },

  colCheck: { width: 50, justifyContent: 'center', alignItems: 'center' },
  colTitle: { flex: 2, paddingHorizontal: 8 },
  colDesc: { flex: 3, paddingHorizontal: 8 },
  colPriority: { width: 90, paddingHorizontal: 4 },
  colDate: { width: 100, paddingHorizontal: 4 },
  colActions: { width: 130, paddingHorizontal: 4 },

  cellText: { fontSize: 14, color: '#1F2937' },
  completedText: { textDecorationLine: 'line-through', color: '#9CA3AF' },
  descText: { color: '#6B7280', fontSize: 13 },

  checkbox: { width: 20, height: 20, borderRadius: 4, borderWidth: 2, borderColor: '#D1D5DB', justifyContent: 'center', alignItems: 'center' },
  checkboxChecked: { backgroundColor: '#4F46E5', borderColor: '#4F46E5' },
  checkmark: { color: '#FFF', fontSize: 12, fontWeight: '700' },

  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, alignSelf: 'flex-start' },
  badgeText: { fontSize: 11, fontWeight: '600', textTransform: 'capitalize' },

  inlinePickerRow: { flexDirection: 'row', gap: 4 },

  actionRow: { flexDirection: 'row', gap: 6 },
  editBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#EEF2FF' },
  editBtnText: { fontSize: 12, color: '#4F46E5', fontWeight: '600' },
  delBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#FEF2F2' },
  delBtnText: { fontSize: 12, color: '#EF4444', fontWeight: '600' },
  saveBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#ECFDF5' },
  saveBtnText: { fontSize: 12, color: '#059669', fontWeight: '600' },
  cancelBtn: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6, backgroundColor: '#F3F4F6' },
  cancelBtnText: { fontSize: 12, color: '#6B7280', fontWeight: '600' },

  editInput: { borderWidth: 1, borderColor: '#6366F1', borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, fontSize: 14, backgroundColor: '#FFF' },

  loadingRow: { padding: 40, alignItems: 'center' },
  loadingText: { color: '#9CA3AF', fontSize: 14 },
  emptyRow: { padding: 40, alignItems: 'center' },
  emptyText: { color: '#9CA3AF', fontSize: 14 },
});
